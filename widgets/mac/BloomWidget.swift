import SwiftUI
import AppKit
import ServiceManagement
import Security

struct BloomTask: Codable, Identifiable {
    let id: String
    var title: String
    var due: String?
    var done: Bool?
    let at: Int64
}

struct Session: Codable {
    var accessToken: String
    var refreshToken: String
    var expiresAt: Double
    var userId: String
}

struct APIError: LocalizedError {
    let status: Int
    let message: String
    var errorDescription: String? { message }
}

enum Keychain {
    static var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: Bundle.main.bundleIdentifier ?? "dev.fugomika.bloomwidget",
         kSecAttrAccount as String: "session"]
    }
    static func load() -> Session? {
        var q = query
        q[kSecReturnData as String] = true
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(Session.self, from: data)
    }
    static func save(_ session: Session?) {
        SecItemDelete(query as CFDictionary)
        guard let session, let data = try? JSONEncoder().encode(session) else { return }
        var q = query
        q[kSecValueData as String] = data
        SecItemAdd(q as CFDictionary, nil)
    }
}

func isoDay(_ date: Date) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
}

func dayLabel(_ day: String) -> String {
    if day.isEmpty { return "Backlog" }
    if day == isoDay(Date()) { return "Hari ini" }
    let parser = DateFormatter()
    parser.locale = Locale(identifier: "en_US_POSIX")
    parser.dateFormat = "yyyy-MM-dd"
    guard let date = parser.date(from: day) else { return day }
    let out = DateFormatter()
    out.locale = Locale(identifier: "id_ID")
    out.dateFormat = "EEEE, d MMM"
    return out.string(from: date)
}

@MainActor
final class Store: ObservableObject {
    @Published var tasks: [BloomTask] = []
    @Published var session = Keychain.load()
    @Published var error = ""
    private var refreshing: Task<Session, Error>?

    init() {
        Task { await reload() }
        Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.reload() }
        }
    }

    var groups: [(day: String, items: [BloomTask])] {
        let today = isoDay(Date())
        var byDay = Dictionary(grouping: tasks.sorted { $0.at < $1.at }) { $0.due ?? "" }
        byDay[today] = byDay[today] ?? []
        let days = byDay.keys.filter { !$0.isEmpty }.sorted()
        var order = Array(days.filter { $0 <= today }.reversed()) + days.filter { $0 > today }
        if byDay[""] != nil { order.append("") }
        return order.map { ($0, byDay[$0]!) }
    }

    var menuTitle: String {
        let today = tasks.filter { $0.due == isoDay(Date()) }
        if session == nil || today.isEmpty { return "" }
        return "\(today.filter { $0.done == true }.count)/\(today.count)"
    }

    private func send(_ path: String, method: String = "GET", token: String? = nil, body: Any? = nil) async throws -> Data {
        var req = URLRequest(url: URL(string: Config.url + path)!, timeoutInterval: 15)
        req.httpMethod = method
        req.cachePolicy = .reloadIgnoringLocalCacheData
        req.setValue(Config.anonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(token ?? Config.anonKey)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let body { req.httpBody = try JSONSerialization.data(withJSONObject: body) }
        let (data, response) = try await URLSession.shared.data(for: req)
        let status = (response as! HTTPURLResponse).statusCode
        if status >= 300 {
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            let message = ["error_description", "msg", "message"].compactMap { json?[$0] as? String }.first
            throw APIError(status: status, message: message ?? "HTTP \(status)")
        }
        return data
    }

    private func authenticate(grant: String, body: [String: String]) async throws -> Session {
        let data = try await send("/auth/v1/token?grant_type=\(grant)", method: "POST", body: body)
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        guard let access = json?["access_token"] as? String,
              let refresh = json?["refresh_token"] as? String,
              let ttl = json?["expires_in"] as? Double,
              let user = (json?["user"] as? [String: Any])?["id"] as? String
        else { throw APIError(status: 0, message: "Respons login tidak dikenali") }
        let new = Session(accessToken: access, refreshToken: refresh, expiresAt: Date().timeIntervalSince1970 + ttl, userId: user)
        Keychain.save(new)
        session = new
        return new
    }

    // Supabase rotates refresh tokens, so concurrent callers must share one refresh
    private func validSession() async throws -> Session {
        guard let current = session else { throw APIError(status: 401, message: "Belum login") }
        if current.expiresAt - Date().timeIntervalSince1970 > 60 { return current }
        if let refreshing { return try await refreshing.value }
        let task = Task { try await authenticate(grant: "refresh_token", body: ["refresh_token": current.refreshToken]) }
        refreshing = task
        defer { refreshing = nil }
        do { return try await task.value }
        catch let e as APIError where e.status == 400 || e.status == 401 {
            signOut()
            throw e
        }
    }

    private func perform(_ work: () async throws -> Void) async {
        do { try await work(); error = "" }
        catch { self.error = error.localizedDescription }
    }

    func signIn(email: String, password: String) async {
        await perform { _ = try await authenticate(grant: "password", body: ["email": email, "password": password]) }
        if session != nil { await reload() }
    }

    func signOut() {
        Keychain.save(nil)
        session = nil
        tasks = []
    }

    func reload() async {
        if session == nil { return }
        await perform {
            let s = try await validSession()
            let cutoff = isoDay(Calendar.current.date(byAdding: .day, value: -14, to: Date())!)
            let data = try await send("/rest/v1/tasks?select=id,title,due,done,at&or=(due.gte.\(cutoff),due.eq.,due.is.null)&order=at.desc", token: s.accessToken)
            tasks = try JSONDecoder().decode([BloomTask].self, from: data)
        }
    }

    func toggle(_ task: BloomTask) async {
        guard let i = tasks.firstIndex(where: { $0.id == task.id }) else { return }
        let done = !(tasks[i].done ?? false)
        tasks[i].done = done
        await perform {
            let s = try await validSession()
            _ = try await send("/rest/v1/tasks?id=eq.\(task.id)", method: "PATCH", token: s.accessToken, body: ["done": done])
        }
        if !error.isEmpty, let j = tasks.firstIndex(where: { $0.id == task.id }) { tasks[j].done = !done }
    }

    func add(_ title: String) async -> Bool {
        await perform {
            let s = try await validSession()
            let task = BloomTask(id: String(UUID().uuidString.lowercased().prefix(8)), title: title, due: isoDay(Date()), done: false, at: Int64(Date().timeIntervalSince1970 * 1000))
            _ = try await send("/rest/v1/tasks", method: "POST", token: s.accessToken, body: [
                "id": task.id, "user_id": s.userId, "title": title, "pri": "medium", "due": task.due!, "done": false, "at": task.at,
            ])
            tasks.append(task)
        }
        return error.isEmpty
    }
}

enum Palette {
    static let ink = Color(red: 0.078, green: 0.141, blue: 0.114)
    static let petal = Color(red: 1.0, green: 0.76, blue: 0.12)
    static var sky: LinearGradient {
        let hour = Calendar.current.component(.hour, from: Date())
        let (top, bottom): (Color, Color) = switch hour {
        case 5..<11: (Color(red: 0.44, green: 0.76, blue: 0.97), Color(red: 1.0, green: 0.90, blue: 0.60))
        case 11..<15: (Color(red: 0.33, green: 0.72, blue: 0.97), Color(red: 0.90, green: 0.98, blue: 0.85))
        case 15..<18: (Color(red: 0.73, green: 0.74, blue: 0.92), Color(red: 1.0, green: 0.83, blue: 0.63))
        default: (Color(red: 0.58, green: 0.64, blue: 0.85), Color(red: 0.86, green: 0.85, blue: 0.94))
        }
        return LinearGradient(colors: [top, bottom], startPoint: .top, endPoint: .bottom)
    }
}

struct Art: View {
    let name: String
    var body: some View {
        if let url = Bundle.main.url(forResource: name, withExtension: "svg"), let image = NSImage(contentsOf: url) {
            Image(nsImage: image).resizable().scaledToFit().accessibilityHidden(true)
        }
    }
}

struct Sticker: ButtonStyle {
    var fill = Color.white
    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: 10)
        let lift: CGFloat = configuration.isPressed ? 0 : 3
        configuration.label
            .font(.system(size: 12, weight: .heavy, design: .rounded))
            .foregroundStyle(Palette.ink)
            .lineLimit(1)
            .padding(.horizontal, 11)
            .padding(.vertical, 6)
            .background(fill, in: shape)
            .overlay(shape.stroke(Palette.ink, lineWidth: 2))
            .background(shape.fill(Palette.ink).offset(y: lift))
            .offset(y: 3 - lift)
    }
}

struct StickerCheck: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack(spacing: 8) {
                RoundedRectangle(cornerRadius: 5)
                    .fill(configuration.isOn ? Palette.petal : .white)
                    .overlay(RoundedRectangle(cornerRadius: 5).stroke(Palette.ink, lineWidth: 2))
                    .overlay { if configuration.isOn { Image(systemName: "checkmark").font(.system(size: 10, weight: .black)) } }
                    .frame(width: 17, height: 17)
                configuration.label.font(.system(size: 13, weight: .semibold, design: .rounded))
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

struct Header: View {
    @ObservedObject var store: Store
    private var night: Bool {
        let hour = Calendar.current.component(.hour, from: Date())
        return hour < 5 || hour >= 18
    }
    var body: some View {
        HStack(spacing: 10) {
            Art(name: night ? "moon" : "sun").frame(width: 46, height: 46)
            VStack(alignment: .leading, spacing: 0) {
                Text("Bloom").font(.system(size: 22, weight: .black, design: .rounded))
                if !store.menuTitle.isEmpty { Text("\(store.menuTitle) selesai hari ini").font(.system(size: 12, weight: .semibold, design: .rounded)) }
            }
            Spacer()
            Art(name: "flower").frame(width: 38, height: 48)
        }
    }
}

struct LoginForm: View {
    @ObservedObject var store: Store
    @State private var email = ""
    @State private var password = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Login ke Bloom").font(.headline)
            TextField("Email", text: $email)
            SecureField("Password widget", text: $password).onSubmit(submit)
            Button("Masuk", action: submit).buttonStyle(Sticker(fill: Palette.petal))
            Text("Buat password di bloom.fugomika.dev → Customize → Password untuk Widget")
                .font(.caption).foregroundStyle(.secondary)
        }
        .textFieldStyle(.roundedBorder)
    }

    func submit() { Task { await store.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password) } }
}

struct TaskList: View {
    @ObservedObject var store: Store
    @State private var draft = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            TextField("Task baru untuk hari ini, lalu Enter", text: $draft)
                .textFieldStyle(.roundedBorder)
                .onSubmit {
                    let title = draft.trimmingCharacters(in: .whitespaces)
                    if title.isEmpty { return }
                    draft = ""
                    Task { if await !store.add(title) { draft = title } }
                }
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 7) {
                    ForEach(store.groups, id: \.day) { group in
                        HStack {
                            Text(dayLabel(group.day)).font(.headline)
                            Spacer()
                            Text("\(group.items.filter { $0.done == true }.count)/\(group.items.count)").foregroundStyle(.secondary)
                        }
                        .padding(.top, 6)
                        ForEach(group.items) { task in
                            Button { Task { await store.toggle(task) } } label: {
                                HStack(alignment: .firstTextBaseline, spacing: 8) {
                                    Image(systemName: task.done == true ? "checkmark.square.fill" : "square")
                                        .foregroundStyle(task.done == true ? Palette.petal : Color.secondary)
                                    Text(task.title)
                                        .strikethrough(task.done == true)
                                        .foregroundStyle(task.done == true ? .secondary : .primary)
                                    Spacer(minLength: 0)
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(12)
            }
            .background(Color(red: 1.0, green: 0.99, blue: 0.96), in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Palette.ink, lineWidth: 2))
        }
    }
}

struct Panel: View {
    @ObservedObject var store: Store
    let desktop: DesktopWindow
    let isDesktop: Bool
    @State private var openAtLogin = SMAppService.mainApp.status == .enabled
    @AppStorage("pinned") private var pinned = true

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Header(store: store)
            if store.session == nil { LoginForm(store: store) } else { TaskList(store: store) }
            if !store.error.isEmpty { Text(store.error).font(.caption).foregroundStyle(.red) }
            if !isDesktop {
                Toggle("Tampilkan di desktop", isOn: $pinned)
                    .toggleStyle(StickerCheck())
                    .onChange(of: pinned) { _, on in desktop.set(on) }
                Toggle("Buka saat login", isOn: $openAtLogin)
                    .toggleStyle(StickerCheck())
                    .onChange(of: openAtLogin) { _, on in
                        do { try on ? SMAppService.mainApp.register() : SMAppService.mainApp.unregister() }
                        catch { store.error = error.localizedDescription }
                    }
                HStack {
                    Button("Refresh") { Task { await store.reload() } }.buttonStyle(Sticker(fill: Palette.petal))
                    Button("Web") { NSWorkspace.shared.open(URL(string: "https://bloom.fugomika.dev")!) }.buttonStyle(Sticker())
                    Spacer()
                    if store.session != nil { Button("Logout") { store.signOut() }.buttonStyle(Sticker()) }
                    Button("Quit") { NSApp.terminate(nil) }.buttonStyle(Sticker(fill: Color(red: 1.0, green: 0.54, blue: 0.49)))
                }
            }
        }
        .padding(14)
        .foregroundStyle(Palette.ink)
        .tint(Palette.petal)
        .background(Palette.sky)
        .environment(\.colorScheme, .light)
    }
}

final class KeyPanel: NSPanel {
    override var canBecomeKey: Bool { true }
}

@MainActor
final class DesktopWindow {
    var store: Store?
    private var panel: KeyPanel?

    func set(_ visible: Bool) {
        guard visible, let store else { panel?.orderOut(nil); return }
        if panel == nil {
            let p = KeyPanel(contentRect: NSRect(x: 0, y: 0, width: 300, height: 460),
                             styleMask: [.titled, .resizable, .fullSizeContentView, .nonactivatingPanel],
                             backing: .buffered, defer: false)
            p.titleVisibility = .hidden
            p.titlebarAppearsTransparent = true
            p.appearance = NSAppearance(named: .aqua)
            p.isMovableByWindowBackground = true
            p.hidesOnDeactivate = false
            // Just above the desktop icons, below every normal window: behaves like a widget
            p.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
            p.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
            let host = NSHostingView(rootView: Panel(store: store, desktop: self, isDesktop: true).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top).background(Palette.sky))
            host.sizingOptions = []
            p.contentView = host
            if let screen = NSScreen.main?.visibleFrame {
                p.setFrameOrigin(NSPoint(x: screen.maxX - 320, y: screen.maxY - 480))
            }
            p.setFrameAutosaveName("BloomDesktop")
            panel = p
        }
        panel?.orderFrontRegardless()
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    let store = Store()
    let desktop = DesktopWindow()

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        desktop.store = store
        desktop.set(UserDefaults.standard.object(forKey: "pinned") as? Bool ?? true)
    }
}

struct MenuLabel: View {
    @ObservedObject var store: Store
    var body: some View {
        HStack {
            Image(systemName: "checklist")
            Text(store.menuTitle)
        }
    }
}

@main
struct BloomWidgetApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var delegate

    var body: some Scene {
        MenuBarExtra {
            Panel(store: delegate.store, desktop: delegate.desktop, isDesktop: false)
                .frame(width: 320, height: 540)
        } label: {
            MenuLabel(store: delegate.store)
        }
        .menuBarExtraStyle(.window)
    }
}
