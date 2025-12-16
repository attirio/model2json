import { isNumber } from './isNumber';
import { responseFine } from './responseFine';
import { responseFail } from './responseFail';
import { ErrorStack } from './ErrorStack';
import { Payload } from '../types/Payload';

const TokenType = {
  CURLY_BRACKET_OPEN: '{',
  CURLY_BRACKET_CLOSE: '}',
  SQUARE_BRACKET_OPEN: '[',
  SQUARE_BRACKET_CLOSE: ']',
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  BOOLEAN: 'BOOLEAN',
  NULL: 'NULL',
  IDENTIFIER: 'IDENTIFIER',
  KV_COLON: ':',
  KV_DOUBLE_COLON: '::',
  COMMA: ',',
  EOF: 'EOF'
} as const

CURLY_BRACKET_OPEN: '{'

CURLY_BRACKET_CLOSE: '}'

SQUARE_BRACKET_OPEN: '['

SQUARE_BRACKET_CLOSE: ']'

STRING: 'STRING'

NUMBER: 'NUMBER'

BOOLEAN: 'BOOLEAN'

NULL: 'NULL'

IDENTIFIER: 'IDENTIFIER'

KV_COLON: ':'

KV_DOUBLE_COLON: '::'

COMMA: ','

EOF: 'EOF'

type ValueOf< TYPE > = TYPE[ keyof TYPE ]

type Token = { type:ValueOf< typeof TokenType >, value:unknown }

type:ValueOf< typeof TokenType >,

value:unknown

class Tokenizer {
  input:string
  position:number
  currentChar:string | null
  tokens:Token[]
  
  constructor( input:string,  ){
    this.input = input
    this.position = 0
    this.currentChar = this.input[ 0 ] || null
    this.tokens = []
  }
  
  lastTokens( n = 10 ){
     return this.tokens.slice( -n ).map( token => token.value ).join( ' ' )
  }

  getCurrentChar(){
    return this.currentChar
  }

  advance(){
    //console.log( "jsonlite.ts: Tokenizer.advance: currentChar: " + this.currentChar )
    this.position ++
    this.currentChar = this.position < this.input.length
      ? this.input[ this.position ]
      : null
  }

  skipComments(){
    // Comentarios de doble barra //
    if( this.currentChar === '/' && this.input[ this.position + 1 ] === '/' ){
      this.advance() // Saltar primer /
      this.advance() // Saltar segundo /
      
      // Avanzar hasta fin de línea
      while( this.currentChar !== null && this.getCurrentChar() !== '\n' )
        this.advance()
      
      if( this.getCurrentChar() === '\n' )
        this.advance() // Saltar el \n

      return true
    }
    
    // Comentarios multilínea /* */
    if (this.currentChar === '/' && this.input[this.position + 1] === '*') {
      this.advance(); // Saltar /
      this.advance(); // Saltar *
      
      // Avanzar hasta encontrar */
      while( this.currentChar !== null && 
             ! ( this.getCurrentChar() === '*' && this.input[ this.position + 1 ] === '/' ) ){
        this.advance()
      }
      
      if (this.currentChar === null) {
        throw new SyntaxError( 'Comentario multilínea sin terminar' )
      }
      
      this.advance() // Saltar *
      this.advance() // Saltar /
      return true
    }
   
    // Comentarios de #
    if( this.currentChar === '#' ){
      const nextChar = this.input[ this.position + 1 ]
      if( ! /[ \!]/.test( nextChar ) )
        return false
      this.advance() // Saltar #
      
      // Avanzar hasta fin de línea
      while( this.currentChar !== null && this.getCurrentChar() !== '\n' ){
        this.advance()
      }
      if( this.getCurrentChar() === '\n' ){
        this.advance() // Saltar el \n
      }
      return true
    }
    
    return false
  }

  skipWhitespace(){
    while( this.currentChar !== null ){
      if( /\s/.test( this.currentChar ) ){
        this.advance()
      }
      else if( this.skipComments() ){
        // Los comentarios fueron manejados por skipComments
      }
      else{
        break
      }
    }
  }

  readString( quoteChar:string ){
    let str = ''
    this.advance() // Saltar la comilla inicial
    
    while( this.currentChar !== null && this.currentChar !== quoteChar ){
      if( this.currentChar === '\\' ){
        this.advance() // Saltar la barra invertida
        // Manejar caracteres escapados
        switch( this.getCurrentChar() ){
          case 'n': str += '\n'; break
          case 't': str += '\t'; break
          case 'r': str += '\r'; break
          case 'b': str += '\b'; break
          case 'f': str += '\f'; break
          case '\\': str += '\\'; break
          case '"': str += '"'; break
          case "'": str += "'"; break
          default: str += '\\' + this.currentChar // Mantener la secuencia de escape desconocida
        }
      }
      else if( /\s/.test( this.currentChar ) ){
        // Colapsar múltiples espacios/tabs a un solo espacio
        str += ' '
        while( /\s/.test( this.currentChar ) )
          this.advance()
        continue
      }
      /*else if( this.currentChar === '\n' || this.currentChar === '\r' ){
        // Reemplazar saltos de línea reales por espacio
        str += ' '
        // Saltar línea completa (incluyendo \r\n)
        while( this.currentChar === '\n' || this.currentChar === '\r' )
          this.advance();
        continue
      }*/
      
      else{
        str += this.currentChar
      }
      this.advance()
    }
    
    if( this.currentChar !== quoteChar ){
      throw new SyntaxError( `Unfinished string in position '${ this.position }', character '${ this.currentChar }'. While workingt at '... ${ this.lastTokens() }'` )
    }
    
    this.advance() // Saltar la comilla final
    return str
  }

  readNumber(){
    let numStr = ''
    while( this.currentChar !== null && /[0-9]/.test( this.currentChar ) ){
      numStr += this.currentChar
      this.advance()
    }
    
    if( this.currentChar === '.' ){
      numStr += '.'
      this.advance()
      while( this.currentChar !== null && /[0-9]/.test( this.currentChar ) ){
        numStr += this.currentChar
        this.advance()
      }
    }
    
    // Notación científica
    if( this.currentChar === 'e' || this.currentChar === 'E' ){
      numStr += this.currentChar
      this.advance()
      if( this.getCurrentChar() === '+' || this.getCurrentChar() === '-' ){
        numStr += this.currentChar
        this.advance()
      }
      while( this.currentChar !== null && /[0-9]/.test( this.currentChar ) ){
        numStr += this.currentChar
        this.advance()
      }
    }
    
    if( isNumber( numStr ) && /[\s\{\}\[\]]/.test( this.input[ this.position ] ) )
      return parseFloat( numStr )
    //console.log( 'jsonlite.ts: Tokenizer.readNumber: almost number', numStr, 'next is', this.input[ this.position ] )
    throw new SyntaxError( `Invalid number in position ${ this.position }. While workingt at '... ${ this.lastTokens() }'` )
  }

  readIdentifier() {
    let id = ''
    // Permitir más caracteres en identificadores sin comillas
    while( this.currentChar !== null && /[\p{L}\p{N}_$\-\.\^\+\-#\/:&|!¡?¿%@\\*~¬°<>]/u.test( this.currentChar ) ){
      id += this.currentChar
      this.advance()
    }
    return id
  }

  getNextToken():Token {
    this.skipWhitespace()
    
    if( this.currentChar === null ){
      return { type: 'EOF', value: null }
    }
    
    // Comillas simples o dobles
    if( this.currentChar === '"' || this.currentChar === "'" ){
      return { type: 'STRING', value: this.readString( this.currentChar ) }
    }
    
    // Números
    if( /[0-9]/.test( this.currentChar ) ){
      const currentChar = this.currentChar
      const position = this.position
      try{
        const number = this.readNumber()
        return { type: 'NUMBER', value: number }
      }
      catch( _error ){
        this.currentChar = currentChar
        this.position = position
      }
    }
    
    // Identificadores (incluyendo booleanos y null)
    if( /[\p{L}\p{N}_$\.\^\+\-#\/:&|!¡?¿%@\\*~¬°<>]/u.test( this.currentChar ) ){
      const id = this.readIdentifier()
      if( id === 'true' || id === 'false' ){
        return { type: 'BOOLEAN', value: id === 'true' }
      }
      if( id === 'null'){
        return { type: 'NULL', value: null }
      }
      return { type: 'IDENTIFIER', value: id }
    }
    
    // Símbolos simples
    const char = this.currentChar
    switch( char ){
      case '{':
        this.advance()
        return { type: TokenType.CURLY_BRACKET_OPEN, value: char }
      case '}':
        this.advance()
        return { type: TokenType.CURLY_BRACKET_CLOSE, value: char }
      case '[':
        this.advance()
        return { type: TokenType.SQUARE_BRACKET_OPEN, value: char }
      case ']':
        this.advance()
        return { type: TokenType.SQUARE_BRACKET_CLOSE, value: char }
      case ',':
        this.advance()
        return { type: TokenType.COMMA, value: char }
      case ':':
        this.advance()
        if( this.currentChar === ':' ){
          this.advance()
          return { type: TokenType.KV_DOUBLE_COLON, value: '::' }
        }
        return { type: TokenType.KV_COLON, value: char }
    }
    
    throw new SyntaxError( `Unexpected character: '${ char }' in position ${ this.position }. While workingt at '... ${ this.lastTokens() }'` )
  }

  tokenize(){
    this.tokens = []
    let token = this.getNextToken()
    while( token.type !== TokenType.EOF ){
      this.tokens.push( token )
      token = this.getNextToken()
    }
    this.tokens.push( token ) // Añadir EOF
    return this.tokens
  }
}

class Parser{

  tokens:Token[]
  currentTokenIndex
  currentToken:Token
  
  constructor( tokens:Token[] ){
    this.tokens = tokens
    this.currentTokenIndex = 0
    this.currentToken = this.tokens[ 0 ]
  }

  getCurrentToken(){
    return this.currentToken
  }

  advance(){
    //console.log( "jsonlite.ts: Parser.advance: currentToken.value: " + this.currentToken.value )
    this.currentTokenIndex++
    this.currentToken = this.tokens[ this.currentTokenIndex ] || { type: TokenType.EOF, value: null }
  }

  eat( tokenType:string ){
    if( this.currentToken.type === tokenType ){
      this.advance()
    }
    else{
      throw new SyntaxError(`Expected '${ tokenType }' but found '${ this.currentToken.type }'. While workingt at '... ${ this.lastTokens() }'` )
    }
  }

  lastTokens( n = 10 ){
    //console.log( 'parserURLArgs.ts: Parser.lastTokens: n', n, 'this.currentTokenIndex - n', this.currentTokenIndex - n )
    return this.tokens.slice( Math.max( 0, this.currentTokenIndex - n ), this.currentTokenIndex ).map( token => token.value ).join( ' ' )
  }

  parse(){
    const value = this.parseValue()
    if( this.currentToken.type !== TokenType.EOF ){
      throw new SyntaxError( `Content found after main value. While workingt at '... ${ this.lastTokens() }'. While workingt at '... ${ this.lastTokens() }'` )
    }
    return value
  }

  parseValue():unknown {
    const token = this.currentToken
    
    switch( token.type ){
      case TokenType.CURLY_BRACKET_OPEN:
        return this.parseObject()
      case TokenType.SQUARE_BRACKET_OPEN:
        return this.parseArray()
      case TokenType.STRING:
      case TokenType.NUMBER:
      case TokenType.BOOLEAN:
      case TokenType.NULL:
      case TokenType.IDENTIFIER:
        this.advance()
        return token.value
        //throw new SyntaxError(`Identificador no permitido como valor: ${token.value}`)
      default:
        throw new SyntaxError( `UUnexpected value '${ token.type }'. While workingt at '... ${ this.lastTokens() }'` )
    }
  }

  parseObject(){
    this.eat( TokenType.CURLY_BRACKET_OPEN )
    const obj:Record< string, unknown > = {}
    let first = true
    
    while( this.currentToken.type !== TokenType.CURLY_BRACKET_CLOSE ){
      if( ! first )
        // Manejar separadores: coma o espacio (ya consumido por el tokenizador)
        if( this.currentToken.type === TokenType.COMMA )
          this.advance()
      
      // Parsear clave
      let key
      if(
          this.currentToken.type === TokenType.STRING
          || this.currentToken.type === TokenType.IDENTIFIER ){
        key = this.currentToken.value
        this.advance()
      }
      else
        throw new SyntaxError( `Key expected ( string or identifier ) but found '${ this.currentToken.type }'. While workingt at '... ${ this.lastTokens() }'` )
      
      
      // Parsear separador clave-valor
      if(
          this.getCurrentToken().type === TokenType.KV_COLON
          || this.getCurrentToken().type === TokenType.KV_DOUBLE_COLON )
        this.advance()
      
      // Parsear valor
      const value = this.parseValue()
      obj[ key as string ] = value
      
      first = false
    }
    
    this.eat( TokenType.CURLY_BRACKET_CLOSE )
    return obj
  }

  parseArray() {
    this.eat( TokenType.SQUARE_BRACKET_OPEN )
    const array = []
    let first = true
    
    while( this.currentToken.type !== TokenType.SQUARE_BRACKET_CLOSE ){
      if( ! first )
        // Manejar separadores: coma o espacio (ya consumido por el tokenizador)
        if( this.currentToken.type === TokenType.COMMA )
          this.advance()
      
      // Parsear valor
      const value = this.parseValue()
      array.push( value )
      
      first = false
    }
    
    this.eat( TokenType.SQUARE_BRACKET_CLOSE )
    return array
  }
}

function parseJsonLite( input:string ) {
  try {
    const tokenizer = new Tokenizer( input )
    const tokens = tokenizer.tokenize()
    const parser = new Parser( tokens )
    const parsed = parser.parse()
    return responseFine( parsed )
  }
  catch( error ){
    return responseFail( new ErrorStack( error, "ParseJSONLiteError", "Please read the stack" ) )
  }
}

function stringify( obj:unknown, loopCount:number, currentIndent = 0, options:StringifyOptions ):string {
  const { omitRootBraces = false, beautify = false, indent = 2 } = options
  
  // Función para escapar strings cuando sea necesario
  const escapeString = ( str:string ) => {
    // Normalizar saltos de línea internos
    //str = str.replace(/[\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    
    // Determinar si necesita comillas
    const needsQuotes = ! /^[\p{L}_$\.][\p{L}\p{N}_$\-\.]*$/u.test( str )
      || str.includes('\\n')
      || str.includes(' ')
      || str.includes(':')
      || str.includes(',')

    if( ! needsQuotes )
      return str;

    // Determinar el tipo de comillas óptimo
    const hasSingle = str.includes( "'" )
    const hasDouble = str.includes( '"' )
    let quoteChar = '"'
    
    if( hasDouble && ! hasSingle )
      quoteChar = "'"

    // Escapar caracteres especiales
    let result = ''
    for( let i = 0; i < str.length; i ++ ){
      const char = str[ i ]
      switch (char) {
        case '\n': result += '\\n'; break // Mantener \n escapado
        case '\t': result += '\\t'; break
        case '\r': result += '\\r'; break
        case '\b': result += '\\b'; break
        case '\f': result += '\\f'; break
        case '\\': result += '\\\\'; break
        case '"': result += hasDouble ? '\\"' : '"'; break
        case "'": result += hasSingle ? "\\'" : "'"; break
        default: result += char
      }
    }

    return quoteChar + result + quoteChar
  }

  // Función para determinar si necesita espacios
  const needsSeparator = ( nextVal:unknown ) => false/*{
    return ! ( typeof nextVal === 'string' && /^[\p{L}_$\.]/u.test( nextVal ) )
  }*/

  if( obj === null)
    return 'null'

  if( typeof obj === 'boolean' )
    return obj ? 'true' : 'false'

  if( typeof obj === 'number' )
    return obj.toString()

  if( typeof obj === 'string' )
    return escapeString( obj )

  if( Array.isArray( obj ) ){
    if( obj.length === 0 )
      return '[]'

    const items = [];
    const newIndent = beautify ? currentIndent + indent : 0
    const separator = beautify ? ' ' : ' '

    for( let i = 0; i < obj.length; i ++ ){
      const item = obj[ i ]
      const nextItem = obj[ i + 1 ]
      const itemStr = stringify( item, loopCount + 1, newIndent, options )
      
      // Agregar separador solo si es necesario
      if( i < obj.length - 1 && needsSeparator( nextItem ) )
        items.push( `${ itemStr },` )
      else
        items.push( itemStr )
    }

    if( beautify ){
      const indentStr = ' '.repeat( newIndent )
      const inner = items.map( item => `${ indentStr }${ item }` ).join( '\n' )
      if( omitRootBraces && loopCount == 0 )
        return `${ inner }\n`
      else
        return `[\n${ inner }\n${ ' '.repeat( currentIndent ) }]`
    }
    if( omitRootBraces && loopCount == 0 )
      return `${ items.join( ' ' ) }`
    else
      return `[${ items.join( ' ' ) }]`
  }

  if( typeof obj === 'object' ){
    //console.log( "jsonlite.ts: stringify: 1. omitRootBraces & loopCount", omitRootBraces, loopCount )
    const keys = Object.keys( obj )
    if( keys.length === 0)
      return '{}'
    //console.log( "jsonlite.ts: stringify: 2. omitRootBraces & loopCount", omitRootBraces, loopCount )

    const items = []
    const newIndent = beautify ? currentIndent + indent : 0
    const separator = beautify ? ' ' : ' '

    for( let i = 0; i < keys.length; i ++ ){
      const key = keys[ i ]
      const value = ( obj as Record< string, unknown > )[ key ]
      const nextKey = keys[ i + 1 ]
      const keyStr = escapeString( key )
      const valueStr = stringify( value, loopCount + 1, newIndent, options )
      
      // Determinar si necesitamos separador
      const needsSep = i < keys.length - 1
        && ( needsSeparator( ( obj as Record< string, unknown > )[ nextKey ] )
          || typeof ( obj as Record< string, unknown > )[ nextKey ] === 'object' )

      // Usar : o :: basado en el tipo de valor
      const separator = ''//typeof value === 'object' && value !== null ? '::' : ':'
      
      const pair = `${ keyStr }${ separator } ${ valueStr }`
      //items.push( needsSep ? `${ pair }, ` : pair )
      items.push( pair )
      //console.log( `jsonlite.ts: stringify: 3-${ i }. omitRootBraces & loopCount`, omitRootBraces, loopCount )

    }
    //console.log( "jsonlite.ts: stringify: 4. omitRootBraces & loopCount", omitRootBraces, loopCount )

    if( beautify ){
      const indentStr = ' '.repeat( newIndent )
      const inner = items.map( item => `${ indentStr }${ item }` ).join( '\n' )
      if( omitRootBraces && loopCount == 0 )
        return `${ inner }\n`
      else
        return `{\n${ inner }\n${ ' '.repeat( currentIndent ) }}`
    }

    if( omitRootBraces && loopCount == 0 )
      return `${ items.join( ' ' ) }`
    else
      return `{${ items.join( ' ' ) }}`
  }

  throw new TypeError( `Type not supported: ${ typeof obj }` )
}

function stringifyJsonLite( obj:unknown, options:StringifyOptions ){
  try{
    let currentIndent = 0
    if( options?.omitRootBraces ) currentIndent = - options.indent!
    return responseFine( stringify( obj, 0, currentIndent, options ) )
  }
  catch( error ){
    return responseFail( new ErrorStack( error, "BeautifyJSONLiteError", "Please read the stack" ) )
  }
}

type StringifyOptions = { omitRootBraces?:boolean, beautify?:boolean, indent?:number }

omitRootBraces?:boolean,

indent?:number

export class Jsonlite{

  static parseConfigFile< OBJECT = unknown >( config:string ){
    const configString:string = Deno.readTextFileSync( config )
    return this.parse< OBJECT >( configString )
  }

  static parse< OBJECT = unknown >( str:string ){
    const firstToken = new Tokenizer( str ).getNextToken()
    if(    firstToken.type == TokenType.CURLY_BRACKET_OPEN
        || firstToken.type == TokenType.SQUARE_BRACKET_OPEN )
      return parseJsonLite( str ) as Payload< OBJECT | ErrorStack >
    const asObject = `{ ${ str } }`
    return parseJsonLite( asObject ) as Payload< OBJECT | ErrorStack >
  }

  static parseArgs< OBJECT = unknown >( str:string ){
    const firstToken = new Tokenizer( str ).getNextToken()
    if( firstToken.type == TokenType.SQUARE_BRACKET_OPEN )
      return parseJsonLite( str ) as Payload< OBJECT | ErrorStack >
    const asArray = `[ ${ str } ]`
    return parseJsonLite( asArray ) as Payload< OBJECT | ErrorStack >
  }

  static stringify( object:unknown, options?:StringifyOptions ){
    const opts:StringifyOptions =
      { ...{ beautify:false, omitRootBraces:false, indent:2 }, ...options }
    //console.log( "jsonlite.ts: Jsonlite.stringify: opts.omitRootBraces", opts.omitRootBraces )
    return stringifyJsonLite( object, opts )
  }

  static beautify( object:unknown, options?:StringifyOptions ){
    const opts:StringifyOptions =
      { ...{ beautify:true, omitRootBraces:false, indent:2 }, ...options }
    return stringifyJsonLite( object, opts )
  }
  
}

