declare module 'sockjs-client' {
  interface SockJSOptions {
    transports?: string | string[];
    sessionId?: number | (() => number);
  }
  interface SockJSStatic {
    new (url: string, _reserved?: unknown, options?: SockJSOptions): WebSocket;
  }
  const SockJS: SockJSStatic;
  export default SockJS;
}
