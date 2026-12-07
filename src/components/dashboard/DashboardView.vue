<script setup>
import { computed } from 'vue'
import { DB, todayKcal, updateTask, updateHabitIns } from '../../composables/useStore.js'
import { streak, today, localDate, thisYM, fmtIDR } from '../../utils/date.js'
import { MONTHS, DAYS, WARDROBE_CATEGORIES } from '../../utils/constants.js'
import { go } from '../../composables/useNavigation.js'
import { confetti } from '../../composables/useConfetti.js'
import ApkButton from '../ui/ApkButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import OutfitCollage from '../wardrobe/OutfitCollage.vue'
import BookCover from '../books/BookCover.vue'

const now = new Date()
const h = now.getHours()
const greeting = h < 12 ? 'Good morning!' : h < 17 ? 'Good afternoon!' : 'Good evening!'
const greetSub = computed(() => {
  const n = new Date()
  return `${DAYS[n.getDay()]}, ${MONTHS[n.getMonth()]} ${n.getDate()} — let's make it count`
})

const t = today()
const stCal    = computed(() => todayKcal().toLocaleString())
const stWkt    = computed(() => DB.workouts.filter(w => w.date === t).length)
const stPend   = computed(() => DB.tasks.filter(x => !x.done).length)
const stStreak = computed(() => DB.habits.reduce((m, h) => Math.max(m, streak(h.ins)), 0))

const todayTasks = computed(() => DB.tasks.filter(x => x.due === localDate()).sort((a, b) => a.at - b.at))
const todayDone  = computed(() => todayTasks.value.filter(x => x.done).length)
const recentNotes = computed(() => [...DB.notes].sort((a, b) => b.at - a.at).slice(0, 3))
const todayWkt    = computed(() => DB.workouts.filter(w => w.date === t))

const kcal = computed(() => todayKcal())
const goal = computed(() => DB.settings.calorieGoal)
const calPct = computed(() => Math.min(kcal.value / goal.value, 1))

const finThisMonth  = computed(() => DB.finance.filter(t => t.date.slice(0, 7) === thisYM() && t.category !== 'adjust'))
const finIncome     = computed(() => finThisMonth.value.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0))
const finExpense    = computed(() => finThisMonth.value.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0))
const finBalance    = computed(() => DB.finance.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0))

const showWardrobe  = computed(() => DB.settings.visibleSections.includes('wardrobe'))
const wrActive      = computed(() => DB.wardrobe.filter(i => i.status !== 'archived'))
const wrTopCats     = computed(() =>
  WARDROBE_CATEGORIES
    .map(c => ({ ...c, count: wrActive.value.filter(i => i.category === c.key).length }))
    .filter(c => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3))
// Rotates daily through favourites (or all outfits) so the pick is stable within a day
const wrOutfitPick  = computed(() => {
  const favs = DB.outfits.filter(o => o.favorite && o.item_ids.length)
  const pool = favs.length ? favs : DB.outfits.filter(o => o.item_ids.length)
  if (!pool.length) return null
  const day = Math.floor(Date.now() / 86400000)
  return pool[day % pool.length]
})

const showBooks     = computed(() => DB.settings.visibleSections.includes('books'))
const bkReading     = computed(() => DB.books.filter(b => b.status === 'reading').slice(0, 3))
const bkYear        = now.getFullYear()
const bkDone        = computed(() => DB.books.filter(b => b.status === 'done' && b.finished_at?.startsWith(String(bkYear))).length)
const bkGoal        = computed(() => DB.readingGoals[bkYear] || 0)

function qToggle(id) {
  const task = DB.tasks.find(x => x.id === id)
  if (task) { const done = !task.done; if (done) confetti(); updateTask(id, { done }) }
}
function qHabit(id) {
  const hb = DB.habits.find(x => x.id === id)
  if (!hb) return
  const newIns = hb.ins.includes(t) ? hb.ins.filter(d => d !== t) : [...hb.ins, t]
  if (!hb.ins.includes(t)) confetti()
  updateHabitIns(id, newIns)
}
</script>

<template>
  <div>
    <div class="sec-head">
      <div class="greeting">{{ greeting }}</div>
      <div class="greeting-sub">{{ greetSub }}</div>
    </div>

    <div class="card today">
      <div class="today-head">
        <h2>Today</h2>
        <span v-if="todayTasks.length">{{ todayDone }} of {{ todayTasks.length }} done</span>
        <button class="btn btn-ghost" @click="go('tasks')">Open tasks</button>
      </div>
      <div v-if="todayTasks.length" class="today-track"><div :style="{ width: `${todayDone / todayTasks.length * 100}%` }"></div></div>
      <div v-if="todayTasks.length" class="today-list">
        <label v-for="x in todayTasks" :key="x.id" class="today-item" :class="{ done: x.done }">
          <input type="checkbox" :checked="x.done" @change="qToggle(x.id)"/>
          <span>{{ x.title }}</span>
        </label>
      </div>
      <p v-else class="today-empty">Nothing planned for today. Add a task to start the list.</p>
    </div>

    <div class="card promo">
      <img src="/art/bee.svg" alt="" />
      <div>
        <h3>Task kamu di home screen HP</h3>
        <p>Pasang widget Android, lalu centang langsung dari sana.</p>
      </div>
      <ApkButton />
    </div>

    <dl class="strip card">
      <div><dt>Calories today</dt><dd>{{ stCal }}</dd></div>
      <div><dt>Workouts today</dt><dd>{{ stWkt }}</dd></div>
      <div><dt>Open tasks</dt><dd>{{ stPend }}</dd></div>
      <div><dt>Best streak</dt><dd>{{ stStreak }}</dd></div>
    </dl>

    <div class="dash-grid">
      <!-- Today's Habits -->
      <div class="card">
        <div class="widget-title">Today's Habits</div>
        <div v-if="DB.habits.length">
          <div v-for="hb in DB.habits" :key="hb.id" class="qitem">
            <span style="font-size:19px">{{ hb.emoji }}</span>
            <span style="flex:1;font-weight:700;font-size:13px">{{ hb.name }}</span>
            <span style="font-size:11px;font-weight:800;color:#F97316">🔥{{ streak(hb.ins) }}</span>
            <div class="chk" :class="{ on: hb.ins.includes(t) }" style="margin-left:8px" @click="qHabit(hb.id)">{{ hb.ins.includes(t) ? '✓' : '' }}</div>
          </div>
        </div>
        <div v-else style="color:var(--muted);font-weight:700;font-size:13px;padding:10px 0">No habits yet — plant one in the Habits tab</div>
      </div>

      <!-- Today's Calories -->
      <div class="card">
        <div class="widget-title">Today's Calories</div>
        <div style="display:flex;align-items:center;gap:14px">
          <svg width="70" height="70" viewBox="0 0 70 70">
            <circle cx="35" cy="35" r="28" fill="none" stroke="#FEF3C7" stroke-width="8"/>
            <circle cx="35" cy="35" r="28" fill="none" :stroke="kcal > goal ? '#EF4444' : '#22C55E'" stroke-width="8"
              :stroke-dasharray="175.93" :stroke-dashoffset="175.93 * (1 - calPct)"
              stroke-linecap="round" transform="rotate(-90 35 35)"/>
          </svg>
          <div>
            <div style="font-family:var(--display); font-weight:700;font-size:20px;color:var(--sun-dk)">{{ kcal.toLocaleString() }}</div>
            <div style="font-size:11px;font-weight:800;color:var(--muted)">of {{ goal.toLocaleString() }} kcal</div>
            <div :style="`font-size:11px;font-weight:800;color:${kcal > goal ? '#DC2626' : 'var(--leaf-dk)'}`">
              {{ kcal > goal ? `${(kcal - goal).toLocaleString()} over` : `${(goal - kcal).toLocaleString()} left` }}
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Workout -->
      <div class="card">
        <div class="widget-title">Recent Workout</div>
        <div v-if="todayWkt.length">
          <div v-for="w in todayWkt" :key="w.id" style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--border)">
            <span style="display:flex;color:var(--red)"><AppIcon name="activity" :size="18" /></span>
            <div>
              <div style="font-weight:800;font-size:13px">{{ w.name }}</div>
              <div style="font-size:11px;color:var(--muted);font-weight:700">{{ w.exercises.length }} exercise{{ w.exercises.length !== 1 ? 's' : '' }}</div>
            </div>
          </div>
        </div>
        <div v-else style="color:var(--muted);font-weight:700;font-size:13px;padding:10px 0">No workouts today</div>
      </div>

      <!-- Finance -->
      <div class="card">
        <div class="widget-title">Finance Bulan Ini</div>
        <div class="fin-mini-row">
          <div class="fin-mini fin-mini-in"><span><AppIcon name="trend-up" :size="16" /></span><span>{{ fmtIDR(finIncome) }}</span><div class="fin-mini-lbl">Masuk</div></div>
          <div class="fin-mini fin-mini-out"><span><AppIcon name="trend-down" :size="16" /></span><span>{{ fmtIDR(finExpense) }}</span><div class="fin-mini-lbl">Keluar</div></div>
        </div>
        <div class="fin-mini-balance" :class="finBalance >= 0 ? 'fin-mini-pos' : 'fin-mini-neg'">
          Saldo total: {{ fmtIDR(finBalance) }}
        </div>
      </div>

      <!-- Wardrobe -->
      <div v-if="showWardrobe" class="card wr-dash" @click="go('wardrobe')">
        <div class="widget-title">Lemari</div>
        <div class="wr-dash-row">
          <div class="wr-dash-stats">
            <div class="wr-dash-n">{{ wrActive.length }}<small> item</small></div>
            <div v-for="c in wrTopCats" :key="c.key" class="wr-dash-cat">
              <span>{{ c.icon }} {{ c.label }}</span><b>{{ c.count }}</b>
            </div>
            <div v-if="!wrActive.length" class="wr-dash-empty">Belum ada item — tap untuk mulai</div>
          </div>
          <div v-if="wrOutfitPick" class="wr-dash-outfit">
            <div class="wr-dash-collage"><OutfitCollage :item-ids="wrOutfitPick.item_ids" /></div>
            <div class="wr-dash-oname">{{ wrOutfitPick.favorite ? '★ ' : '' }}{{ wrOutfitPick.name }}</div>
          </div>
        </div>
      </div>

      <!-- Books -->
      <div v-if="showBooks" class="card bk-dash" @click="go('books')">
        <div class="widget-title">Sedang Dibaca</div>
        <div v-if="bkReading.length" class="bk-dash-list">
          <div v-for="b in bkReading" :key="b.id" class="bk-dash-book">
            <div class="bk-dash-cover"><BookCover :book="b" /></div>
            <div class="bk-dash-title">{{ b.title }}</div>
          </div>
        </div>
        <div v-else class="wr-dash-empty">Belum ada buku yang dibaca — tap untuk pilih</div>
        <div class="bk-dash-goal">
          <div class="bk-dash-goal-lbl">
            <span>Target {{ bkYear }}</span>
            <b>{{ bkDone }}{{ bkGoal ? ` / ${bkGoal}` : '' }} buku</b>
          </div>
          <div v-if="bkGoal" class="bk-dash-track"><div class="bk-dash-fill" :style="`width:${Math.min(100, bkDone / bkGoal * 100)}%`"></div></div>
        </div>
      </div>

      <!-- Recent Notes -->
      <div class="card dash-full">
        <div class="widget-title">Recent Notes</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px">
          <div v-if="recentNotes.length" v-for="n in recentNotes" :key="n.id"
            :style="`background:${n.color};border-radius:12px;padding:12px;cursor:pointer;transition:transform .18s`"
            @mouseover="$event.target.closest('div').style.transform='translateY(-3px)'"
            @mouseout="$event.target.closest('div').style.transform=''"
          >
            <div style="font-family:var(--display); font-weight:700;font-size:13px;margin-bottom:4px">{{ n.title }}</div>
            <div style="font-size:11px;font-weight:600;opacity:.7;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:pre-line">{{ n.body }}</div>
          </div>
          <div v-else style="color:var(--muted);font-weight:700;font-size:13px;padding:10px 0">No notes yet</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.greeting { font-family:var(--display); font-weight:800; font-size:clamp(34px,5vw,58px); letter-spacing:-.035em; line-height:1 }
.greeting-sub { font-size:15px; font-weight:600; color:var(--muted); margin-top:10px }
.sec-head { margin-bottom:28px }
.today { margin-bottom:18px }
.promo { display:flex; align-items:center; gap:16px; margin-bottom:18px; flex-wrap:wrap }
.promo img { width:70px }
.promo > div { flex:1; min-width:200px }
.promo h3 { font-family:var(--display); font-weight:800; font-size:19px }
.promo p { font-size:13px; font-weight:600; color:var(--muted) }
.strip { display:grid; grid-template-columns:repeat(4,1fr); padding:14px 4px; margin-bottom:14px }
.strip > div { display:flex; flex-direction:column-reverse; padding:0 20px; border-left:1px solid var(--border) }
.strip > div:first-child { border-left:none }
.strip dt { font-size:12.5px; font-weight:600; color:var(--muted) }
.strip dd { font-family:var(--display); font-weight:800; font-size:30px; line-height:1.15; font-variant-numeric:tabular-nums }
.today-head { display:flex; align-items:baseline; gap:12px; flex-wrap:wrap }
.today-head h2 { font-family:var(--display); font-weight:800; font-size:28px; letter-spacing:-.02em }
.today-head span { font-size:13px; font-weight:700; color:var(--muted) }
.today-head .btn { margin-left:auto; align-self:center }
.today-track { height:8px; border-radius:8px; background:rgba(20,36,29,.08); margin:12px 0 8px; overflow:hidden }
.today-track div { height:100%; border-radius:8px; background:var(--sun); transition:width .35s ease }
.today-list { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); column-gap:24px }
.today-item { display:flex; align-items:center; gap:11px; padding:10px 0; cursor:pointer; font-size:14.5px; font-weight:600; min-width:0; overflow-wrap:anywhere }
.today-item input { width:20px; height:20px; flex-shrink:0; accent-color:var(--sun); cursor:pointer }
.today-item.done span { text-decoration:line-through; color:var(--muted) }
.today-empty { font-size:14px; font-weight:600; color:var(--muted); margin-top:10px }
.dash-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px }
.dash-full { grid-column:1/-1 }
.qitem { display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid var(--border) }
.qitem:last-child { border-bottom:none }
.chk { width:22px; height:22px; border-radius:7px; border:2.5px solid #D1D5DB; cursor:pointer; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:12px; transition:all .18s; user-select:none }
.chk:hover:not(.on) { border-color:var(--sun); background:var(--sun-lt) }
.chk.on { background:var(--sun); border-color:var(--sun); color:#1A0E00; font-weight:900 }
.fin-mini-row { display:flex; gap:10px; margin-bottom:10px }
.fin-mini { flex:1; background:var(--bg); border-radius:var(--r-sm); padding:10px 12px; text-align:center; font-family:var(--display); font-weight:700; font-size:14px }
.fin-mini span:first-child { display:flex; justify-content:center; margin-bottom:4px }
.fin-mini-lbl { font-size:9px; font-weight:900;   color:var(--muted); font-family:var(--body); margin-top:2px }
.fin-mini-in  { color:var(--leaf-dk) }
.fin-mini-out { color:#DC2626 }
.fin-mini-balance { font-size:12px; font-weight:800; text-align:center; padding:6px 0 0 }
.fin-mini-pos { color:var(--leaf-dk) }
.fin-mini-neg { color:#DC2626 }

.bk-dash { cursor:pointer }
.bk-dash-list { display:flex; gap:12px; margin-bottom:12px }
.bk-dash-book { width:76px; min-width:0 }
.bk-dash-cover { aspect-ratio:2/3; border-radius:6px; overflow:hidden; box-shadow:var(--sh) }
.bk-dash-title { font-size:10.5px; font-weight:800; margin-top:5px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; line-height:1.2 }
.bk-dash-goal { margin-top:10px }
.bk-dash-goal-lbl { display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:var(--muted); margin-bottom:6px }
.bk-dash-goal-lbl b { color:var(--text) }
.bk-dash-track { height:8px; border-radius:8px; background:rgba(0,0,0,.06); overflow:hidden }
.bk-dash-fill { height:100%; background:var(--purple); border-radius:8px }

.wr-dash { cursor:pointer }
.wr-dash-row { display:flex; gap:14px; align-items:flex-start }
.wr-dash-stats { flex:1; min-width:0; display:flex; flex-direction:column; gap:6px }
.wr-dash-n { font-family:var(--display); font-weight:700; font-size:30px; line-height:1; color:#BE185D; margin-bottom:4px }
.wr-dash-n small { font-size:14px; color:var(--muted) }
.wr-dash-cat { display:flex; justify-content:space-between; font-size:12px; font-weight:800; background:var(--bg); border-radius:var(--r-xs); padding:6px 10px }
.wr-dash-empty { font-size:12px; font-weight:700; color:var(--muted) }
.wr-dash-outfit { width:112px; flex-shrink:0 }
.wr-dash-collage { aspect-ratio:1; border-radius:var(--r-sm); overflow:hidden }
.wr-dash-oname { font-size:11px; font-weight:800; margin-top:5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:center }
@media(max-width:960px) {
  .dash-grid { grid-template-columns:1fr }
}
@media(max-width:600px) {
  .strip { grid-template-columns:1fr 1fr; row-gap:14px }
  .strip > div:nth-child(3) { border-left:none }
  .greeting-sub { font-size:13px }
  .dash-grid { gap:12px }
}
</style>
