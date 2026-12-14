import DOMPurify from 'isomorphic-dompurify';
// Canonical articles need ordered lists/emphasis/headings that the social editor
// deliberately omits. Keep the upstream sanitizer and its consumers unchanged.
export function sanitizeCanonicalHtml(value:string):string {
 const paragraphs=value.replace(/<(\/?)(div|section|article)\b[^<>]*>/gi,'<$1p>');
 return DOMPurify.sanitize(paragraphs,{
  ALLOWED_TAGS:['p','br','strong','b','em','i','u','s','code','pre','blockquote','a','ul','ol','li','h1','h2','h3','h4','h5','h6','span','img','hr','table','thead','tbody','tfoot','tr','th','td','caption','colgroup','col'],
  ALLOWED_ATTR:['dir','href','target','rel','src','alt','class','start','colspan','rowspan','data-mention-id','data-mention-label','data-btty-asset-version'],
  ALLOW_DATA_ATTR:false,ADD_URI_SAFE_ATTR:['data-mention-id','data-mention-label','data-btty-asset-version','start','colspan','rowspan'],ALLOWED_URI_REGEXP:/^(?:https?:|mailto:|\/|#)/i,
 });
}
