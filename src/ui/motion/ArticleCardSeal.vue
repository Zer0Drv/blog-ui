<template><canvas ref="seal" width="552" height="330" aria-hidden="true" /></template>

<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue'

const props = defineProps<{ identity: string }>()
const seal = useTemplateRef<HTMLCanvasElement>('seal')

function engrave() {
  const ctx = seal.value?.getContext('2d')
  if (!ctx) return
  let hash = 2166136261
  for (const character of props.identity) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0
  hash = (hash ^ hash >>> 16) >>> 0
  const palettes = [
    ['#351828', '#883f58', '#f0c28c'], ['#201c37', '#665288', '#dfc3e8'],
    ['#152e34', '#356966', '#c7e0ca'], ['#32271d', '#8b623b', '#f3d491']
  ]
  const [shadow, mid, foil] = palettes[hash % palettes.length]
  const tau = Math.PI * 2
  const petals = 5 + (hash >>> 3) % 6
  ctx.save()
  ctx.scale(2, 2)
  const field = ctx.createRadialGradient(150, 66, 3, 135, 96, 180)
  field.addColorStop(0, mid)
  field.addColorStop(.8, shadow)
  ctx.fillStyle = field
  ctx.fillRect(0, 0, 276, 165)
  ctx.translate(138, 83)
  ctx.strokeStyle = foil
  ctx.fillStyle = foil
  for (const radius of [50, 54, 70, 74, 103, 110]) {
    ctx.globalAlpha = radius > 75 ? .17 : .52
    ctx.lineWidth = radius === 54 ? 1 : .42
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, tau)
    ctx.stroke()
  }
  ctx.rotate(((hash >>> 5) % 12) * Math.PI / 24)
  ctx.globalAlpha = .66
  ctx.lineWidth = .52
  for (let ribbon = 0; ribbon < 7; ribbon++) {
    ctx.beginPath()
    for (let i = 0; i <= 440; i++) {
      const angle = i / 440 * tau
      const radius = 45 + 18 * Math.cos(petals * angle + ribbon * .15) + 3 * Math.sin(3 * angle)
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
      if (!i) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  for (let i = 0; i < 60; i++) {
    const angle = tau * i / 60
    const outer = i % 5 ? 73 : 78
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * 71, Math.sin(angle) * 71)
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
    ctx.stroke()
  }
  ctx.rotate(-Math.PI / 2)
  const points = 4 + (hash >>> 9) % 3
  for (let i = 0; i < points; i++) {
    const a = i * tau / points, b = a + Math.PI / points, c = a + tau / points
    const vx = 35 * Math.cos(a), vy = 35 * Math.sin(a)
    const sx = 12 * Math.cos(b), sy = 12 * Math.sin(b)
    ctx.globalAlpha = .95
    ctx.beginPath()
    ctx.moveTo(0, 0); ctx.lineTo(vx, vy); ctx.lineTo(sx, sy); ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = .29
    ctx.beginPath()
    ctx.moveTo(0, 0); ctx.lineTo(sx, sy); ctx.lineTo(35 * Math.cos(c), 35 * Math.sin(c)); ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

onMounted(engrave)
watch(() => props.identity, engrave)
</script>
