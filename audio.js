// =========================
// WEB AUDIO SOUND ENGINE
// =========================
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContextClass();

function playTone({
    freq = 440,
    endFreq = freq,
    duration = 0.1,
    volume = 0.2,
    type = "square"
}) {
    // 1. SAFETY CHECK: Ensure AudioConfig exists and SFX is enabled
    // (We use a fallback just in case audio.js loads before app.js)
    const config = window.AudioConfig || { sfxEnabled: true, sfxVolume: 1.0 };
    if (!config.sfxEnabled) return; // Exit immediately if muted

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, endFreq),
        audioCtx.currentTime + duration
    );

    // 2. APPLY MASTER VOLUME MODIFIER
    // Multiplies the base volume (e.g., 0.18) by the slider value (0.0 to 1.0)
    const finalVolume = volume * config.sfxVolume;

    gain.gain.setValueAtTime(finalVolume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.0001,
        audioCtx.currentTime + duration
    );

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

const SFX = {

    shoot() {
        playTone({
            freq: 900,
            endFreq: 300,
            duration: 0.05,
            volume: 0.08,
            type: "square"
        });
    },

    playerHit() {
        playTone({
            freq: 180,
            endFreq: 70,
            duration: 0.15,
            volume: 0.18,
            type: "sawtooth"
        });
    },

    enemyHit() {
        playTone({
            freq: 500,
            endFreq: 220,
            duration: 0.07,
            volume: 0.12,
            type: "triangle"
        });
    },

    bossHit() {
        playTone({
            freq: 250,
            endFreq: 120,
            duration: 0.15,
            volume: 0.18,
            type: "sawtooth"
        });
    },

    enemyDead() {
        playTone({
            freq: 400,
            endFreq: 60,
            duration: 0.18,
            volume: 0.18,
            type: "triangle"
        });
    },

    bossDead() {
        playTone({
            freq: 600,
            endFreq: 40,
            duration: 0.7,
            volume: 0.28,
            type: "sawtooth"
        });

        setTimeout(() => {
            playTone({
                freq: 250,
                endFreq: 50,
                duration: 0.45,
                volume: 0.22,
                type: "square"
            });
        }, 150);
    },

    playerDead() {
        playTone({
            freq: 300,
            endFreq: 40,
            duration: 1.0,
            volume: 0.3,
            type: "sawtooth"
        });
    }
};