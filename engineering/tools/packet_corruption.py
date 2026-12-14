import binascii,struct
def valid(p): return len(p)==25 and binascii.crc_hqx(p[:23],65535)==int.from_bytes(p[23:],"little")
def packet(i):
 body=struct.pack("<IHHIH3H3b",i+1,1,1,1700000000,600,99,199,149,0,5,0)
 return body+struct.pack("<H",binascii.crc_hqx(body,65535))
if __name__=="__main__":
 clean=bad=0
 for i in range(100):
  p=bytearray(packet(i))
  if i%10==0:
   p[i%23]^=1; assert not valid(p);bad+=1
  else: assert valid(p);clean+=1
 print(f"OFFLINE ONLY: {clean} accepted, {bad} corrupt rejected")
