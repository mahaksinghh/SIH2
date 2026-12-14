"""Capture raw bench serial lines without modifying an existing file."""
import argparse,csv,datetime,hashlib,pathlib
p=argparse.ArgumentParser();p.add_argument("port");p.add_argument("output");p.add_argument("--count",type=int,required=True);p.add_argument("--card",required=True);a=p.parse_args()
if a.count<1: p.error("positive count required")
import serial
path=pathlib.Path(a.output)
with serial.Serial(a.port,115200,timeout=5) as s,path.open("x",newline="") as f:
 w=csv.writer(f);w.writerow(["utc","card_id","r","g","b","raw"])
 for i in range(a.count):
  line=s.readline().decode("ascii",errors="strict").strip().split(",")
  if len(line)!=4: raise ValueError("Missing/malformed sensor frame; incomplete run")
  vals=[float(x) for x in line]
  import math
  if not all(math.isfinite(x) and x>=0 for x in vals): raise ValueError("Invalid sample")
  w.writerow([datetime.datetime.now(datetime.timezone.utc).isoformat(),a.card,*line]);f.flush()
print(hashlib.sha256(path.read_bytes()).hexdigest())
