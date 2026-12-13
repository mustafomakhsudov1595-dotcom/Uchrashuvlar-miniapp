#!/usr/bin/env python3
"""Smart Pro reklama v2 — sintez qilingan musiqa va ovoz effektlari (ffmpeg)."""
import subprocess, sys

OUT = sys.argv[1]
DUR = 28
inputs, chains, labels = [], [], []

def add(src, t, vol=1.0):
    i = len(inputs) // 4
    inputs.extend(["-f", "lavfi", "-i", src])
    ms = int(t * 1000)
    chains.append(f"[{i}:a]adelay={ms}|{ms},volume={vol}[s{i}]")
    labels.append(f"[s{i}]")

def boom(t, g=1.0):
    add("aevalsrc='(sin(2*PI*(38*t+7.5*(1-exp(-12*t))))*exp(-4*t)+0.3*(2*random(0)-1)*exp(-45*t))':d=1.1:s=44100", t, g)
def tick(t, g=1.0):
    add("aevalsrc='0.5*sin(2*PI*2400*t)*exp(-110*t)':d=0.07:s=44100", t, g)
def chime(t, f=1318, g=1.0):
    add(f"aevalsrc='0.5*(sin(2*PI*{f}*t)+0.4*sin(2*PI*{f*2}*t))*exp(-5*t)':d=0.9:s=44100", t, g)
def pop(t, g=1.0):
    add("aevalsrc='0.6*sin(2*PI*(500*t+3000*t*t))*exp(-26*t)':d=0.2:s=44100", t, g)
def whoosh(t, d=0.6, g=0.6):
    add(f"anoisesrc=d={d}:c=white:a=0.7,bandpass=f=2200:width_type=q:w=0.5,afade=t=in:d={d*0.7},afade=t=out:st={d*0.7}:d={d*0.3}", t, g)
def riser(t, d=0.9, g=0.8):
    add(f"aevalsrc='0.35*(sin(2*PI*(150*t+500*t*t))+0.5*(2*random(0)-1))*pow(t/{d},2)':d={d}:s=44100", t, g)
def glitch(t, g=0.7):
    add("aevalsrc='0.4*(2*gte(sin(2*PI*180*t),0)-1)*sin(2*PI*28*t)*exp(-9*t)+0.3*(2*random(0)-1)*exp(-25*t)':d=0.35:s=44100", t, g)

# --- hook
boom(0.0, 1.0); whoosh(0.0, 0.3, .5)
boom(0.8, .8); boom(0.94, .5); whoosh(0.7, .3, .5)
glitch(1.7, .9); boom(1.7, .7)
# number roll ticks (15 000 000 -> 0, 2.7..3.8)
for k in range(1, 22):
    p = 1 - (1 - k / 22) ** (1 / 2.2)
    tick(2.7 + 1.1 * p, 0.7)
riser(3.0, 0.9, .6)
boom(3.9, 1.2); whoosh(3.9, .5, .6)
# --- logo
riser(4.1, 0.8, .9)
boom(4.9, 1.2); chime(5.4, 1318, .6); chime(5.55, 1760, .45); whoosh(4.9, .8, .5)
# --- beats
for k, bt in enumerate([7.6, 10.1, 12.6, 15.1]):
    boom(bt, .9 if k else 1.1); whoosh(bt - .1, .45, .55)
    chime(bt + .25, [1047, 1175, 1319, 1568][k], .8)
# --- chat
whoosh(17.5, .5, .5); boom(17.6, .7)
pop(18.0); pop(19.6, .9); pop(20.6); pop(21.55, .9)
for tt in (18.7, 18.85, 19.0, 21.0, 21.12):
    tick(tt, .5)
# --- CTA
boom(22.4, 1.2); whoosh(22.3, .6, .6)
chime(23.6, 1568, .8); chime(23.75, 2093, .5)
for k in range(0, 6):
    tick(24.0 + k * 0.6, .35)

# --- music bed
add(f"aevalsrc='0.10*sin(2*PI*55*t)+0.07*sin(2*PI*82.4*t)+0.045*sin(2*PI*110*t*(1+0.002*sin(2*PI*0.2*t)))+0.03*sin(2*PI*164.8*t)':d={DUR}:s=44100", 0, 1.0)
# kick 120bpm from 4.9
add(f"aevalsrc='gte(t,4.9)*lt(t,26.5)*0.75*sin(2*PI*52*mod(t,0.5)*(1+3*exp(-12*mod(t,0.5))))*exp(-7*mod(t,0.5))':d={DUR}:s=44100", 0, 1.0)
# off-beat hat
add(f"aevalsrc='gte(t,7.6)*lt(t,26.5)*0.16*(2*random(0)-1)*exp(-70*mod(t+0.25,0.5))':d={DUR}:s=44100", 0, 1.0)
# bass line (A - F - C - G, every 2s) from 7.6
add(f"aevalsrc='gte(t,7.6)*lt(t,26.5)*0.22*sin(2*PI*(55*if(lt(mod(t,8),2),1,if(lt(mod(t,8),4),0.7937,if(lt(mod(t,8),6),0.5946*1.0,0.8909)))*2)*t)*(0.6+0.4*exp(-6*mod(t,0.5)))':d={DUR}:s=44100", 0, 1.0)
# arpeggio 8ths from 7.6
add(f"aevalsrc='gte(t,7.6)*lt(t,26.5)*0.09*sin(2*PI*(220*pow(2,(if(lt(mod(floor(t/0.25),4),1),0,if(lt(mod(floor(t/0.25),4),2),3,if(lt(mod(floor(t/0.25),4),3),7,12))))/12))*t)*exp(-9*mod(t,0.25))':d={DUR}:s=44100", 0, 1.0)

n = len(labels)
graph = ";".join(chains) + ";" + "".join(labels) + \
    f"amix=inputs={n}:normalize=0:duration=longest,lowpass=f=9000,afade=t=in:d=0.05,afade=t=out:st=26:d=2,volume=1.15,alimiter=limit=0.92[a]"
cmd = ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", graph, "-map", "[a]", "-t", str(DUR), OUT]
subprocess.run(cmd, check=True)
print("ok", n, "inputs")
