import { Payload } from '../types/Payload';

export function responseFine< CONTENT >
    ( content:CONTENT ){
  return { success: true, content } as Payload< CONTENT >
}

