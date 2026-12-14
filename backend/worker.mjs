import catalog from '../data/catalog.json';
import {createHandler} from './api/handler.mjs';
import {authorizeInference} from './security/budget.mjs';
import {createJumbulaHandler} from './api/jumbula-handler.mjs';
export {InferenceBudget} from './security/budget.mjs';
const handle=createHandler(catalog);
const handleJumbula=createJumbulaHandler();
export default {fetch(request,env){const path=new URL(request.url).pathname;if(path==='/jumbula-console.html'){if(env.JUMBULA_CONSOLE_VISIBLE!=='true'||env.JUMBULA_QA_ENABLED!=='true')return new Response(null,{status:404});return env.ASSETS?env.ASSETS.fetch(request):new Response(null,{status:404});}if(path.startsWith('/api/internal/jumbula/'))return handleJumbula(request,env);if(!path.startsWith('/api/')&&path!=='/health'&&path!=='/favicon.ico'&&env.ASSETS)return env.ASSETS.fetch(request);return handle(request,{AI:env.AI,ENABLE_AI:env.ENABLE_AI,authorizeInference:r=>authorizeInference(r,env)});}};
