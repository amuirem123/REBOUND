# REBOUND — THE LAST REFLECTION (GDD)

## 1. Overview
- **Genre**: 2D Top-Down Pixel Art Bullet-Hell / Boss Rush
- **Resolution**: 480 × 270 native pixel buffer (16:9), scaled cleanly to viewport
- **Target Frame Rate**: 60 FPS (`requestAnimationFrame` + `deltaTime`)
- **Core Pillar**: *"Enemy projectiles are both your greatest peril and your deadliest weapon."*

## 2. Core Controls & Combat Balance
- **Move**: `W A S D` or Arrow Keys
- **Aim & Basic Bolt**: Mouse Aim + Left Click (hold for continuous fire, 1 DMG)
- **Reflect (`Space`)**: 0.22s active parry ring around player, 0.8s cooldown. Reflects reflectable projectiles back at their emitter for 2+ DMG, +15 Energy, heavy Posture damage, cyan flash, shockwave, and hit-stop/shake feedback.
- **Dash (`Shift`)**: 120px dash in movement direction (0.18s i-frames, 1.2s cooldown). Essential for avoiding unreflectable attacks (charges, shockwaves, beams, ground zones).
- **Ultimate — Release (`Q`)**: Requires 100 Energy. Unleashes an arcane burst that vaporizes nearby reflectable bullets and deals massive HP and Posture damage to the boss.
- **Pause**: `Esc` or `P`

## 3. Elemental Projectiles
- **Fire (Red/Orange)**: Reflect hit triggers an additional fiery explosion AoE (+2 bonus DMG).
- **Ice (Blue/Cyan)**: Reflect hit chills the boss, reducing movement speed by 45% for 3 seconds.
- **Lightning (Purple/Yellow)**: Reflect hit deals heavy Posture/Stagger damage.
- **Void (Black/Magenta)**: Reflected Void orb magnetically pulls nearby enemy bullets inward.

## 4. Boss Rush Lineup
1. **잿불의 수호자 (Ashen Warden)**: Fallen flame-blade knight. Fireballs, ember fans, telegraphed blade dash, wide flame shockwave.
2. **서리의 마녀 (Frost Witch)**: Cryomancer. Radial ice shards, homing frost orbs, telegraphed ice zones, blink-teleport combos.
3. **심연의 감시자 (Abyssal Watcher)**: Eldritch void eye. Circular barrages, void eruption markers, Bullet-Absorbing Shroud (blocks reflections while active), sweeping void beam.
4. **거울의 왕 (The Mirror King)**: 3-phase final boss. Phase 1 tests pure parry/dash; Phase 2 introduces Mirror Stance that re-absorbs/splits reflected bolts; Phase 3 fuses Fire, Ice, and Lightning mechanics.
