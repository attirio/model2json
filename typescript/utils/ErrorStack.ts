export class ErrorStack{
  name:string
  message:string
  parent:ErrorStack | unknown = null
  stack = new Error().stack
  errorStack = true
  constructor( parent:ErrorStack | unknown, name?:string, message?:string ){
    this.name = name || "GenericError"
    this.message = message || "Unknown reason"
    this.parent = parent
  }
}

