// The same room number is printed and used as the QR link fragment.
// Host octets and port make the number usable on a device with no server address.
export function inviteNumber(url:string,code:string){
  const u=new URL(url)
  return 'GY-'+u.hostname.split('.').map(v=>Number(v).toString(16).padStart(2,'0')).join('').toUpperCase()+'-'+Number(u.port).toString(16).padStart(4,'0').toUpperCase()+'-'+code
}
export function parseInvite(value:string){
  const num=value.trim().toUpperCase().replace(/^.*#JOIN=/,'').replace(/[\s-]/g,'')
  const m=num.match(/^GY([0-9A-F]{8})([0-9A-F]{4})([0-9A-F]{10})$/)
  if(!m)return
  const ip=m[1].match(/../g)!.map(x=>parseInt(x,16)).join('.')
  const port=parseInt(m[2],16)
  if(!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)||port<1024)return
  const url='http://'+ip+':'+port+'/'
  return {url,code:m[3],link:url+'#join='+inviteNumber(url,m[3])}
}
