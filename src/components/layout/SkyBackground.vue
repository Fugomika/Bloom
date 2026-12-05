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
  return { left: `${66 + p * 28}%`, top: `${9 - Math.sin(p * Math.PI) * 7}%` }
})

const PETALS = Array.from({ length: 12 }, (_, i) => i * 30)
// x, head height, size
const FLOWERS = [
  [40, 150, 1.1], [112, 190, .75], [176, 168, .9], [262, 208, .6],
  [400, 214, .5], [560, 220, .45], [880, 216, .5], [1040, 205, .6],
  [1150, 172, .85], [1228, 196, .7], [1310, 140, 1.2], [1400, 178, .9],
]
const CLOUDS = [{ left: '56%', top: '2%', width: '130px' }, { left: '50%', top: '27%', width: '100px' }, { left: '88%', top: '44%', width: '170px' }, { left: '4%', top: '40%', width: '120px' }]
const STARS = [[6, 9], [14, 22], [23, 6], [31, 17], [44, 8], [52, 26], [63, 12], [71, 4], [79, 21], [88, 10], [95, 28], [38, 31]]
</script>

<template>
  <div class="sky" :class="period" aria-hidden="true">
    <template v-if="period === 'night'">
      <i v-for="[x, y] in STARS" :key="x" class="star" :style="{ left: x + '%', top: y + '%' }"></i>
    </template>
    <img v-for="c in CLOUDS" :key="c.left" class="cloud" src="/art/cloud.svg" alt="" :style="c" />
    <img class="orb" :src="period === 'night' ? '/art/moon.svg' : '/art/sun.svg'" alt="" :style="orb" />
    <svg class="field" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice">
      <path class="hill far" d="M0 170C190 90 380 120 560 165S930 225 1110 150s250-60 330-40V300H0Z" />
      <path class="hill mid" d="M0 215c160-55 330-45 520 0s330 40 520-5 290-45 400-5V300H0Z" />
      <g v-for="[x, y, s] in FLOWERS" :key="x">
        <path class="stem" :d="`M${x} ${y}q${12 * s} ${55 * s} 0 300`" :stroke-width="4.5 * s" />
        <ellipse class="leaf" :cx="x + 17 * s" :cy="y + 52 * s" :rx="17 * s" :ry="7 * s" :transform="`rotate(-28 ${x + 17 * s} ${y + 52 * s})`" />
        <g :transform="`translate(${x} ${y}) scale(${s})`">
          <ellipse v-for="a in PETALS" :key="a" class="petal" cy="-25" rx="7" ry="17" :transform="`rotate(${a})`" />
          <circle r="15" class="seed" />
          <g v-if="s >= .85" class="face">
            <circle cx="-5" cy="-3" r="2" /><circle cx="5" cy="-3" r="2" />
            <path d="M-5 4q5 5 10 0" />
          </g>
        </g>
      </g>
      <path class="hill near" d="M0 268c240-34 460-6 700 6s510-34 740-14v40H0Z" />
    </svg>
    <img class="bee" src="/art/bee.svg" alt="" />
  </div>
</template>

<style scoped>
/* Every sky stays light enough for dark text, so no view needs a second colour scheme */
.sky { position:fixed; inset:0; z-index:-1; overflow:hidden; pointer-events:none }
.morning { --far:#B4E39A; --mid:#86D07A; --near:#4FB566; background:linear-gradient(#6FC3F7, #B8E6FB 48%, #FFE59A) }
.noon    { --far:#AEE58E; --mid:#7DD071; --near:#47B35F; background:linear-gradient(#55B8F8, #A9E0FD 55%, #E6F9D8) }
.evening { --far:#C9D084; --mid:#95BE6E; --near:#5FA060; background:linear-gradient(#9C9CF0, #FFB3C1 45%, #FFC66B) }
.night   { --far:#8FB5B4; --mid:#6A9C98; --near:#4A807B; background:linear-gradient(#7C8BE0, #AAB2F0 50%, #DCCFF5) }
.orb { position:absolute; width:130px; height:130px; margin-left:-65px; filter:drop-shadow(0 0 28px rgba(255,236,140,.9)) }
.cloud { position:absolute; opacity:.92 }
.bee { position:absolute; right:7%; bottom:min(31vh, 262px); width:70px; animation:buzz 5s ease-in-out infinite }
@keyframes buzz { 50% { transform:translate(-26px,-14px) rotate(-8deg) } }
.face circle { fill:#FFF4D6 }
.face path { fill:none; stroke:#FFF4D6; stroke-width:2.5; stroke-linecap:round }
.star { position:absolute; width:4px; height:4px; border-radius:50%; background:#fff }
.field { position:absolute; left:0; bottom:0; width:100%; height:min(38vh, 320px) }
.far { fill:var(--far) }
.mid { fill:var(--mid) }
.near { fill:var(--near) }
.stem { fill:none; stroke:#2E8B57 }
.leaf { fill:#5C9A66 }
.petal { fill:#FFC21F; stroke:#14241D; stroke-width:1.6 }
.seed { fill:#7A3E0E; stroke:#9A5518; stroke-width:4 }
.night .petal { fill:#E5BB4E }
@media (max-width:600px) { .orb { width:84px; height:84px; margin-left:-42px } .field { height:210px } .cloud { transform:scale(.65) } .bee { width:48px; bottom:190px } }
</style>
