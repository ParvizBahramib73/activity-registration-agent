// Stateless simulation only: no account, inventory mutation, or payment provider.
export const participants=Object.freeze([{id:'demo-child-8',name:'Demo child (8)',age:8},{id:'demo-child-11',name:'Demo child (11)',age:11}].map(Object.freeze));
export async function simulateRegistration(service,body) {
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['programId','participantId','demoSignedIn','confirm','requestId'].includes(k)))return {status:400,error:'Invalid simulation request'};
 if(typeof body.programId!=='string'||body.programId.length>80||typeof body.participantId!=='string'||body.demoSignedIn!==true||typeof body.confirm!=='boolean'||typeof body.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.requestId))return {status:400,error:'Complete the demo sign-in and selection'};
 const participant=participants.find(p=>p.id===body.participantId);
 const program=service.getDetails(body.programId);
 if(!program||!participant)return {status:404,error:'Demo program or participant not found'};
 if(program.remainingSeats<1||participant.age<program.minAge||participant.age>program.maxAge)return {status:409,error:'This program is full or does not match the demo participant age'};
 const review={synthetic:true,programId:program.programId,programName:program.name,participant:participant.name,price:program.price,amountChargedMinor:0};
 if(!body.confirm)return {status:200,data:{...review,state:'review'}};
 const bytes=new TextEncoder().encode(JSON.stringify([program.tenantId,program.programId,participant.id,body.requestId]));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 const reference='DEMO-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('').slice(0,20).toUpperCase();
 return {status:200,data:{...review,state:'simulated-confirmation',reference}};
}
