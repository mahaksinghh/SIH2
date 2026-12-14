import argparse,csv,sys
p=argparse.ArgumentParser();p.add_argument("pc");p.add_argument("esp32");a=p.parse_args()
def load(path):
 with open(path,newline="") as f:
  reader=csv.DictReader(f);rows=list(reader)
  if not rows or not reader.fieldnames:raise ValueError("No output")
  return reader.fieldnames,rows
x,y=load(a.pc),load(a.esp32)
if x!=y:sys.exit("FAIL: output mismatch")
print("MATCH: "+str(len(x[1]))+" rows; physical provenance must be reviewed")
