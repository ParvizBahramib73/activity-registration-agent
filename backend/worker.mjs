import catalog from '../data/catalog.json';
import {createHandler} from './api/handler.mjs';
const handle=createHandler(catalog);
export default {fetch(request,env){return handle(request,env);}};
