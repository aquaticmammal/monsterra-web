// Copy/activate only with explicit deployment approval. No binding values live here.
import {handle} from "../../../logic.mjs";
export const onRequest = ({request,env}) => handle(request,env);
