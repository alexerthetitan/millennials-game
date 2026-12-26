# M-095: the sound of the snatch, one file for each carrier and number of people there. Run from the root of the repo.
import subprocess, os
A = 'shared/audio/sfx/'; V = 'shared/audio/sebi/horror/m4a/L23.m4a'; M = 'shared/audio/music/'; P = 'shared/audio/players/m4a/'
OUT = 'shared/snatch/sound/'; os.makedirs(OUT, exist_ok=True)
# What the carrier shouts as they are thrown: their own line, its first second.
YELL = {'alex': ('A04', 1.0), 'rada': ('R03', 1.2), 'marica': ('M03', 1.1), 'klax': ('K03', 1.1)}
THUDS = [(5.0, 1.7, ''), (5.09, 1.4, 'asetrate=44100*.9,aresample=48000'), (5.19, 1.2, 'asetrate=44100*1.08,aresample=48000'), (5.27, 1.3, 'asetrate=44100*.84,aresample=48000')]
def events(who, n):
    line, long = YELL[who]
    # M-141: nothing hums, breathes or beats before he is there: an ordinary door, then the dark. The leaf goes on swinging and the flat goes on
    # sounding until he comes: a sudden silence would say it too.
    ev = [(0, A+'redDoorCreak.m4a', 1.6, 'atrim=0:2.75,afade=t=out:st=2.5:d=0.25'), (0, 'shared/audio/horror/bed.m4a', .25, 'atrim=0:8.3'),
      (1.75, A+'powerCut.m4a', 2.2, ''),
      (2.5, A+'omenHit.m4a', .7, ''), (2.62, A+'sebiGrowl.m4a', .45, 'afade=t=out:st=0.5:d=0.4'),
      (3.17, A+'earGrab-1.m4a', 1, ''), (3.17, A+'bloodHit.m4a', .6, ''),
      (3.32, V, 1.15, 'atrim=1.15:2.35,asetpts=PTS-STARTPTS'),
      (4.42, 'tools/snatch/rip.m4a', 1.5, ''), (4.45, A+'omenSlam.m4a', .9, ''), (4.47, A+'sebiGrowl.m4a', .7, ''),
      (4.62, P+line+'.m4a', .8, f'atrim=0:{long},afade=t=out:st={long-.2}:d=0.2'),
      (5.93, A+'omenSlam.m4a', .8, ''), (5.95, 'tools/snatch/door.m4a', 1.2, ''),
      (6.7, V, .85, 'atrim=3.42:4.849,asetpts=PTS-STARTPTS,lowpass=f=3200,aecho=0.8:0.7:90|170:0.45|0.28'),
      (2.55, M+'chase.m4a', .3, 'atrim=0:5.8,afade=t=in:d=0.3,afade=t=out:st=4.3:d=1.5')]
    ev += [(t, A+'dropThud.m4a', g, x) for t, g, x in THUDS[:n]]
    for i in range(9):
        t = 5.02 + i * .275; near = t < 6.4
        ev.append((t, A+f'footstep-{i%6+1}.m4a', 1.1 * (1 if near else .45), '' if near else 'aecho=0.8:0.7:110:0.4'))
    return ev
for who in YELL:
    for n in range(1, 5):
        cmd, f, ev = ['ffmpeg', '-v', 'error', '-y'], [], events(who, n)
        for i, (t, p, g, x) in enumerate(ev):
            cmd += ['-i', p]; f.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,{x+',' if x else ''}volume={g},adelay={int(t*1000)}:all=1[a{i}]")
        f.append(''.join(f'[a{i}]' for i in range(len(ev))) + f'amix={len(ev)}:normalize=0:duration=longest,lowpass=f=7000,lowpass=f=7000,alimiter=limit=0.85:level=0,apad=whole_dur=8.4,atrim=0:8.333,afade=t=out:st=8:d=0.33[a]')
        subprocess.run(cmd + ['-filter_complex', ';'.join(f), '-map', '[a]', '-map_metadata', '-1', '-t', '8.333', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', f'{OUT}{who}-{n}.m4a'], check=True)
