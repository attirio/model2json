import { ErrorStack } from '../utils/ErrorStack';

export type Payload< CONTENT = ErrorStack >
  = CONTENT extends ErrorStack
    ? { success:false, error:CONTENT }
    : { success:true, content:CONTENT }

