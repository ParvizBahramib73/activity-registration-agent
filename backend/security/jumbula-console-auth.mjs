const encoder=new TextEncoder();
async function digest(value){return new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)));}
function constantTimeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;}
export async function authorizeJumbulaConsole(request,env){
 const expected=env.JUMBULA_INTERNAL_TOKEN;
 const header=request.headers.get('Authorization')??'';
 const candidate=header.startsWith('Bearer ')?header.slice(7):'';
 const expectedValid=typeof expected==='string'&&expected.length>=40&&expected.length<=256;
 const candidateValid=candidate.length>=40&&candidate.length<=256&&!/[\\u0000-\\u0020]/.test(candidate);
 const url=new URL(request.url);
 const origin=request.headers.get('Origin');
 const sameOrigin=origin===null||origin===url.origin;
 const fetchSite=request.headers.get('Sec-Fetch-Site');
 const sameSite=fetchSite===null||fetchSite==='same-origin'||fetchSite==='none';
 const [a,b]=await Promise.all([digest(expectedValid?expected:'invalid-server-token'),digest(candidateValid?candidate:'invalid-client-token')]);
 return env.JUMBULA_QA_ENABLED==='true'&&expectedValid&&candidateValid&&sameOrigin&&sameSite&&constantTimeEqual(a,b);
}
