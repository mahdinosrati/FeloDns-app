export function expiryLabel(epoch, english, now=Date.now()){
 if (!epoch) return english?'Unlimited':'نامحدود'
 const seconds=Math.ceil(epoch-now/1000)
 if (seconds<=0) return english?'Expired':'منقضی شده'
 const days=Math.floor(seconds/86400)
 if (days) return days+(english?(days===1?' day':' days'):' روز')
 return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
   .map(n=>String(n).padStart(2,'0')).join(':')
}
