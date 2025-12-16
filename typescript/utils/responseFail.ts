import { ErrorStack } from './ErrorStack';
import { Payload } from '../types/Payload';

export function responseFail
    ( error:ErrorStack ):Payload< ErrorStack > {
  return { success: false, error }
}

