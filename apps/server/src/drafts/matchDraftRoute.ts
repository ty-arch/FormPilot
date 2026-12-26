export type DraftRoute =
  | { kind: 'get'; id: string }
  | { kind: 'save'; id: string }
  | { kind: 'methodNotAllowed'; allow: 'GET, PUT' }
  | { kind: 'notFound' };

export function matchDraftRoute(method: string, url: string | URL): DraftRoute {
  const { pathname } = typeof url === 'string' ? new URL(url, 'http://localhost') : url;
  const reg = /^\/api\/drafts\/([^/]+)$/;
  const matchArr = pathname.match(reg);
  if (!matchArr) {
    return {
      kind: 'notFound',
    };
  }

  const id = matchArr[1];
  switch (method) {
    case 'GET':
      return { kind: 'get', id };
    case 'PUT':
      return { kind: 'save', id };
    default:
      return {
        kind: 'methodNotAllowed',
        allow: 'GET, PUT',
      };
  }
}
