import assert from 'node:assert/strict'
import {expiryLabel} from '../web/expiry.mjs'
for(const [ttl,fa,en] of [[null,'نامحدود','Unlimited'],[-1,'منقضی شده','Expired'],[0,'منقضی شده','Expired'],[1,'00:00:01','00:00:01'],[600,'00:10:00','00:10:00'],[86399,'23:59:59','23:59:59'],[86400,'1 روز','1 day'],[172800,'2 روز','2 days']]){
 const epoch=ttl===null?null:100+ttl
 assert.equal(expiryLabel(epoch,false,100000),fa)
 assert.equal(expiryLabel(epoch,true,100000),en)
}
console.log('16 expiry checks passed')
