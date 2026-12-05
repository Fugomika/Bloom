<script setup>
import { computed, ref } from 'vue'
import { MONTHS } from '../../utils/constants.js'
import { DB } from '../../composables/useStore.js'
import SettingsModal from '../settings/SettingsModal.vue'
import AppIcon from '../ui/AppIcon.vue'
import BloomLogo from '../ui/BloomLogo.vue'

defineProps({ active: String })
const emit = defineEmits(['navigate', 'signout'])

const now = new Date()
const dayNum = now.getDate()
const monthYear = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`

const showSettings = ref(false)

const ALL_NAV = [
  { s: 'dashboard', icon: 'home',         label: 'Dashboard' },
  { s: 'tasks',     icon: 'tasks',        label: 'Tasks' },
  { s: 'habits',    icon: 'flame',        label: 'Habits' },
  { s: 'calories',  icon: 'apple',        label: 'Diet' },
  { s: 'workout',   icon: 'activity',     label: 'Workout' },
  { s: 'notes',     icon: 'note',         label: 'Notes' },
  { s: 'life',      icon: 'calendar',     label: 'Life' },
  { s: 'watchlist', icon: 'clapperboard', label: 'Watchlist' },
  { s: 'finance',   icon: 'wallet',       label: 'Finance' },
  { s: 'wardrobe',  icon: 'shirt',        label: 'Wardrobe' },
  { s: 'books',     icon: 'book',         label: 'Books' },
]

const NAV = computed(() =>
  ALL_NAV.filter(n => n.s === 'dashboard' || DB.settings.visibleSections.includes(n.s))
)
</script>

<template>
  <aside class="sidebar">
    <div class="logo"><BloomLogo :size="34" /><span class="logo-text">Bloom</span></div>
    <div class="nav-lbl">Menu</div>
    <button
      v-for="n in NAV" :key="n.s"
      class="nav-btn" :class="{ active: active === n.s }" :data-s="n.s"
      @click="emit('navigate', n.s)"
    >
      <div class="nav-icon"><AppIcon :name="n.icon" :size="15" /></div>
      <span>{{ n.label }}</span>
    </button>

    <div class="sidebar-foot">
      <div class="date-chip">
        <div class="big">{{ dayNum }}</div>
        <div class="lbl" style="opacity:.6;font-size:11px;margin-top:1px">{{ monthYear }}</div>
      </div>
      <button class="foot-btn" @click="showSettings = true" title="Customize">
        <span class="nav-icon" style="background:rgba(255,255,255,.08)"><AppIcon name="sliders" :size="14" /></span>
        <span>Customize</span>
      </button>
      <a class="foot-btn" href="/downloads/bloom-widget.apk" download="bloom-widget.apk" title="Download APK Android">
        <span class="nav-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg></span>
        <span>Download APK</span>
      </a>
      <button class="foot-btn signout-btn" @click="emit('signout')" title="Sign out">
        <span class="nav-icon" style="background:rgba(255,255,255,.08)"><AppIcon name="logout" :size="14" /></span>
        <span>Sign out</span>
      </button>
    </div>
  </aside>

  <SettingsModal :open="showSettings" @close="showSettings = false" />
</template>

<style scoped>
.sidebar { width:224px; margin:12px 0 12px 12px; height:calc(100vh - 24px); height:calc(100dvh - 24px); background:rgba(20,36,29,.95); border-radius:26px; box-shadow:var(--sh-lg); display:flex; flex-direction:column; padding:16px 10px 6px; flex-shrink:0; z-index:20; overflow-y:auto; scrollbar-width:none }
.sidebar::-webkit-scrollbar { display:none }
.logo { display:flex; align-items:center; gap:10px; padding:4px 12px 18px; font-family:var(--display); font-weight:800; font-size:25px; letter-spacing:-.02em; color:#fff }
.nav-lbl { display:none }
.nav-btn, .foot-btn { text-decoration:none; width:100%; display:flex; align-items:center; gap:11px; padding:7px 12px; border-radius:13px; border:none; background:none; cursor:pointer; color:rgba(255,255,255,.68); font-family:var(--body); font-size:13.5px; font-weight:600; text-align:left; flex-shrink:0; transition:background .15s,color .15s }
.nav-btn:hover, .foot-btn:hover { background:var(--sidebar-hover); color:#fff }
.nav-btn.active { background:var(--sun); color:var(--sidebar); font-weight:800 }
.nav-icon { width:24px; height:24px; display:flex; align-items:center; justify-content:center; flex-shrink:0; background:none !important }
.sidebar-foot { margin-top:auto; padding-top:10px; display:flex; flex-direction:column }
.signout-btn:hover { background:rgba(229,72,77,.22); color:#FFB4B6 }
.date-chip { display:flex; align-items:baseline; gap:8px; padding:12px; margin-bottom:6px; border-top:1px solid rgba(255,255,255,.1); color:#fff }
.date-chip .big { font-family:var(--display); font-weight:800; font-size:28px; color:var(--sun); line-height:1 }
.date-chip .lbl { margin:0 !important; font-size:12px !important }

@media(max-width:960px) {
  .sidebar { width:60px; padding:14px 7px 6px }
  .logo span:not(:first-child), .nav-btn > span:not(.nav-icon), .foot-btn > span:not(.nav-icon), .date-chip { display:none }
  .nav-btn, .foot-btn { justify-content:center; padding:9px }
  .logo { padding:4px 0 16px; justify-content:center }
}
@media(max-width:600px) { .sidebar { display:none } }
</style>
