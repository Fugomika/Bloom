<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'

const clock = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }
const hour = ref(clock())
const timer = setInterval(() => { hour.value = clock() }, 10 * 60 * 1000)
onBeforeUnmount(() => clearInterval(timer))

const period = computed(() => {
  const h = hour.value
  if (h >= 5 && h < 11) return 'morning'
  if (h >= 11 && h < 15) return 'noon'
  if (h >= 15 && h < 18.5) return 'evening'
  return 'night'
})

// The sun (or moon) crosses the sky over its 12 hours, rising and setting at the edges
const orb = computed(() => {
  const t = period.value === 'night' ? ((hour.value + 6) % 24) / 12 : (hour.value - 6) / 12
  const p = Math.min(1, Math.max(0, t))
  // kept to the right-hand side so it never sits behind a page title
  return { left: `${66 + p * 28}%`, top: `${12 - Math.sin(p * Math.PI) * 8}%` }
})

const PETALS = Array.from({ length: 12 }, (_, i) => i * 30)
// x, head height, size
const FLOWERS = [
  [40, 150, 1.1], [112, 190, .75], [176, 168, .9], [262, 208, .6],
  [400, 214, .5], [560, 220, .45], [880, 216, .5], [1040, 205, .6],
  [1150, 172, .85], [1228, 196, .7], [1310, 140, 1.2], [1400, 178, .9],
]
const STARS = [[6, 9], [14, 22], [23, 6], [31, 17], [44, 8], [52, 26], [63, 12], [71, 4], [79, 21], [88, 10], [95, 28], [38, 31]]
</script>

<template>
  <div class="sky" :class="period" aria-hidden="true">
    <template v-if="period === 'night'">
      <i v-for="[x, y] in STARS" :key="x" class="star" :style="{ left: x + '%', top: y + '%' }"></i>
    </template>
    <div class="orb" :style="orb"></div>
    <svg class="field" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice">
      <path class="hill far" d="M0 170C190 90 380 120 560 165S930 225 1110 150s250-60 330-40V300H0Z" />
      <path class="hill mid" d="M0 215c160-55 330-45 520 0s330 40 520-5 290-45 400-5V300H0Z" />
      <g v-for="[x, y, s] in FLOWERS" :key="x">
        <path class="stem" :d="`M${x} ${y}q${12 * s} ${55 * s} 0 300`" :stroke-width="4.5 * s" />
        <ellipse class="leaf" :cx="x + 17 * s" :cy="y + 52 * s" :rx="17 * s" :ry="7 * s" :transform="`rotate(-28 ${x + 17 * s} ${y + 52 * s})`" />
        <g :transform="`translate(${x} ${y}) scale(${s})`">
          <ellipse v-for="a in PETALS" :key="a" class="petal" cy="-25" rx="7" ry="17" :transform="`rotate(${a})`" />
          <circle r="15" class="seed" />
        </g>
      </g>
      <path class="hill near" d="M0 268c240-34 460-6 700 6s510-34 740-14v40H0Z" />
    </svg>
  </div>
</template>

<style scoped>
/* Every sky stays light enough for dark text, so no view needs a second colour scheme */
.sky { position:fixed; inset:0; z-index:-1; overflow:hidden; pointer-events:none }
.morning { --far:#BFDFC2; --mid:#9CCB9F; --near:#7DB488; background:linear-gradient(#A8D8F4, #D9EEF6 48%, #FFEBC4) }
.noon    { --far:#BDE0B6; --mid:#98CC93; --near:#79B57B; background:linear-gradient(#93CDF5, #CBE9FA 55%, #EEF8EE) }
.evening { --far:#C9C9AE; --mid:#A5B995; --near:#86A482; background:linear-gradient(#B9BDEB, #F3CFD6 45%, #FFD3A1) }
.night   { --far:#9DB2BE; --mid:#82A0A4; --near:#6B8D8B; background:linear-gradient(#95A2D8, #BCC3E8 50%, #DCD8EF) }
.orb { position:absolute; width:76px; height:76px; margin-left:-38px; border-radius:50%; background:#FFD352; box-shadow:0 0 0 18px rgba(255,214,90,.28), 0 0 0 40px rgba(255,214,90,.14) }
.evening .orb { background:#FF9E57; box-shadow:0 0 0 18px rgba(255,158,87,.26), 0 0 0 40px rgba(255,158,87,.13) }
.night .orb { background:#FFF8E1; box-shadow:inset -18px -8px 0 #E7E0C8, 0 0 40px 8px rgba(255,248,225,.55) }
.star { position:absolute; width:4px; height:4px; border-radius:50%; background:#fff }
.field { position:absolute; left:0; bottom:0; width:100%; height:min(38vh, 320px) }
.far { fill:var(--far) }
.mid { fill:var(--mid) }
.near { fill:var(--near) }
.stem { fill:none; stroke:#4F8A5B }
.leaf { fill:#5C9A66 }
.petal { fill:#FFC21F }
.seed { fill:#7A3E0E; stroke:#9A5518; stroke-width:4 }
.night .petal { fill:#E5BB4E }
@media (max-width:600px) { .orb { width:52px; height:52px; margin-left:-26px } .field { height:210px } }
</style>
