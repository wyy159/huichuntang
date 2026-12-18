"""Regenerate the seven replaceable WAVs with Python 3 and NumPy."""
import wave
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets/resources/music'
SR = 22050
TAU = 2 * np.pi
BEAT = 60 / 100


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def edge(t, attack=.004, release=.032):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def pluck(f, duration):
    t = clock(duration)
    p = TAU * f * (t - .00013 * np.exp(-70*t))
    return edge(t, .002, .09) * sum(
        a * np.sin(k*p) * np.exp(-d*t/duration)
        for k, a, d in [(1, 1, 4), (2.001, .46, 7), (3.005, .22, 11),
                        (4.013, .1, 18), (5.02, .13, 28)])


def flute(f, duration, rng):
    t = clock(duration)
    vib = np.sin(TAU*5.3*t) * (1 - np.exp(-5*t))
    p = TAU*f*(t + .00058*np.exp(-30*t) + .00009*vib)
    air = np.convolve(rng.normal(size=t.size), np.ones(6)/6, 'same')
    tone = np.sin(p) + .19*np.sin(2*p) + .089*np.sin(3*p) + .037*air
    return tone * edge(t, .065, .12) * (.93 + .07*vib) * np.exp(-.42*t)


def score():
    # 16 bars in D pentatonic. Degrees below zero descend into the bass.
    rng = np.random.default_rng(920)
    mix = np.zeros(round(64*BEAT*SR))

    def play(beat, degree, gain, length=2.4, wind=False):
        f = hz(62 + 12*(degree//5) + (0, 2, 4, 7, 9)[degree % 5])
        sig = flute(f, length*BEAT, rng) if wind else pluck(f, length*BEAT)
        # Render decays across the downbeat, including the last bar's pickup.
        ix = (round(beat*BEAT*SR) + np.arange(sig.size)) % mix.size
        mix[ix] += gain * sig

    roots = [-5,-7,-6,-5, -3,-7,-6,-5, -7,-3,-4,-6, -5,-7,-6,-5]
    patterns = [[0,3,5,3], [0,3,5,7], [0,5,3,5], [0,3,5,3]]
    for bar, root in enumerate(roots):
        for j, interval in enumerate(patterns[bar//4]):
            play(4*bar + (0,1.02,2,3.035)[j], root+interval,
                 (.47,.22,.27,.18)[j]*rng.uniform(.91,1.04), 3 if not j else 2)
    # Each slot is an eighth note. Plucked calls give way to longer flute answers.
    calls = ['2.34.3.1','0..1.2..','1.3..4.3','2...0..1',
             '2..45.4.','3.2..0..','1..3..1.','0....12.',
             '3....0..','2...4..2','1....3..','4..3.1..',
             '2.34.3.1','0..2.3.4','3.1..2.1','0.....01']
    for bar, line in enumerate(calls):
        for i, c in enumerate(line):
            if c != '.':
                play(4*bar + .5*i + .023*(i%2), int(c),
                     (.39 if bar//4 != 2 else .23) * (1 if i%2 == 0 else .79), 1.75)
    for at, degree, beats in [(6,4,1.45),(8,3,1.9),(10,1,.86),(11,0,2.5),
            (18,2,1.5),(20,3,1),(21,4,1.8),(23,3,.85),(24,1,2.5),(27,0,2),
            (32,3,1.4),(33.5,4,.51),(34,5,1.9),(36,4,1.3),(37.5,2,2),
            (40,1,1),(41,2,.96),(42,3,1.43),(43.5,4,.55),(44,3,1.8),(46,1,1.6),
            (50,0,1.5),(52,2,2.4),(55,4,.9),(56,3,1.7),(58,1,1.5),(60,0,2.2)]:
        play(at, degree, .245 if 32 <= at < 48 else .186, beats, True)
    room = sum(g*np.roll(mix, round(delay*SR)) for delay,g in
               [(.043,.09),(.087,.075),(.152,.06),(.301,.055),(.456,.04)])
    return np.tanh(.94*(mix+room))


def chime(f, seconds):
    t = clock(seconds)
    return edge(t, .0015) * sum(a*np.sin(TAU*f*k*t)*np.exp(-d*t/seconds)
        for k,a,d in [(1,1,4),(1.008,.2,5),(2.71,.32,8),(4.15,.13,15)])


def sequence(*events):
    parts = [(round(delay*SR), sig) for delay,sig in events]
    out = np.zeros(max(start+sig.size for start,sig in parts))
    for start,sig in parts:
        out[start:start+sig.size] += sig
    return out


def coins():
    # Three coins strike in quick succession, with quieter, detuned rebounds.
    rng = np.random.default_rng(728)

    def strike(note, duration):
        t = clock(duration)
        phase = TAU * hz(note) * t
        # A short impact and unevenly spaced modes give each rim a metallic ring.
        impact = (.32*rng.normal(size=t.size) + .7*np.sin(.37*phase)) * np.exp(-245*t)
        ring = sum(amp*np.sin(ratio*phase + rng.uniform(0, TAU))*np.exp(-decay*t/duration)
                   for ratio, amp, decay in [(1, .79, 5), (1.012, .26, 6), (1.87, .44, 9),
                                             (2.64, .35, 11), (3.83, .18, 14), (5.17, .1, 26)])
        return edge(t, .00045, .022) * (impact + ring)

    return sequence((0, .86*strike(86, .19)), (.032, .43*strike(85.3, .1)),
                    (.089, .95*strike(90, .22)), (.128, .38*strike(89.5, .09)),
                    (.19, strike(93, .38)), (.246, .31*strike(90.4, .16)))


def fire():
    rng = np.random.default_rng(528)
    t = clock(.43)
    noise = rng.normal(size=t.size)
    def low(n):
        return np.convolve(noise, np.ones(n)/n, 'same')
    rush = (low(14)-low(104)) * edge(t, .078, .14) * np.exp(-5*t)
    return sequence((0, rush), (.006,.18*pluck(165,.16)), (.048,.07*pluck(1050,.036)),
                    (.132,.046*pluck(1440,.047)), (.213,.038*pluck(780,.03)))


def save(name, x, peak):
    pcm = np.rint(x * (peak*32767/np.max(np.abs(x)))).astype('<i2')
    path = OUT / (name+'.wav')
    with wave.open(str(path), 'wb') as w:
        w.setparams((1, 2, SR, 0, 'NONE', 'not compressed'))
        w.writeframes(pcm.tobytes())
    with wave.open(str(path), 'rb') as w:
        assert w.getparams()[:4] == (1, 2, SR, pcm.size)
        restored = np.frombuffer(w.readframes(pcm.size), '<i2').astype(float)
        assert np.array_equal(restored, pcm) and 0 < np.max(abs(restored)) < 32767
        seam = abs(restored[0] - restored[-1])
        assert seam <= np.percentile(abs(np.diff(restored)), 99)
        print(name, path.stat().st_size, f'{pcm.size/SR:.3f}s peak {max(abs(restored))/32768:.3f}',
              f'RMS {10*np.log10(np.mean((restored/32768)**2)):.1f} dBFS seam {seam:.0f}')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    save('bgm', score(), .55)
    save('cash', coins(), .62)
    save('bell', sequence((0,chime(740,.73)),(.175,.55*chime(587,.74))), .42)
    save('ready', sequence((0,pluck(440,.34)),(.105,pluck(587,.36)),(.223,chime(880,.54))), .5)
    save('tap', pluck(660,.068)+.47*pluck(360,.068), .32)
    save('loss', sequence((0,pluck(370,.32)),(.167,.88*pluck(247,.46))), .36)
    save('fire', fire(), .47)
