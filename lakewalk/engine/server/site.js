import {roomRequest} from './meeting.js';
import {ROOM_PATH} from '../src/room-wire.js';

export default {
  fetch(request,env){
    if(new URL(request.url).pathname===ROOM_PATH)return roomRequest(request,env.DB);
    // Static files normally come from the hosting platform. A deployment
    // without the asset binding can still serve the standalone room route.
    if(env.ASSETS)return env.ASSETS.fetch(request);
    const url=new URL(request.url);
    return Response.redirect('https://odysa.github.io/madison-simulator/'+url.pathname.slice(1)+url.search,302)
  }
};
