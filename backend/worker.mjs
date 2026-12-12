import catalog from '../data/catalog.json';
import {createHandler} from './api/handler.mjs';
import {authorizeInference} from './security/budget.mjs';
export {InferenceBudget} from './security/budget.mjs';
const handle=createHandler(catalog);
export default {fetch(request,env){return handle(request,{AI:env.AI,ENABLE_AI:env.ENABLE_AI,authorizeInference:r=>authorizeInference(r,env)});}};
