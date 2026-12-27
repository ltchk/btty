'use client';
import React,{createContext,useContext} from 'react';
import {SocialToolIcon} from './social-tool-icons';
import {SocialTextBudget,splitSocialText,socialTextCount} from './social-text-limits';

// Only the SOCIAL preview opts in. ARTICLE and every ordinary RichPreview keep
// their existing rendering when no budget is supplied.
export const SocialTextBudgetContext=createContext<SocialTextBudget|null>(null);
export function useSocialTextBudget(){return useContext(SocialTextBudgetContext);}
export function limitedSocialText(text:string,budget:SocialTextBudget|null,key?:number):React.ReactNode{
 if(budget?.limit===undefined)return text;
 const {before,after}=splitSocialText(text,budget.limit,budget.platform);
 return <React.Fragment key={key}>{before}{after&&<span className="b-social-text-overflow">{after}</span>}</React.Fragment>;
}
export function LimitedPreviewText({text}:{text:string}){return <>{limitedSocialText(text,useSocialTextBudget())}</>;}

// Each rich text leaf consumes the same account budget. Semantic line breaks
// count too; generated overflow marks never enter the editor or saved HTML.
export function richSocialTextBudget(budget:SocialTextBudget|null){
 let used=0,started=false,last='';
 const consume=(text:string)=>{used+=socialTextCount(text,budget?.platform||'');if(text){started=true;last=text.slice(-1);}};
 return {
  get position(){return used;},
  boundary(force=false){if(force||started&&last!=='\n')consume('\n');},
  text(text:string,key:number){const rendered=budget?.limit===undefined?text:limitedSocialText(text,{...budget,limit:Math.max(0,budget.limit-used)},key);consume(text);return rendered;},
 };
}

export type SocialTextWarning={clientId:string;integrationId:string;platform:string;label:string;accountName:string;count:number;limit:number;excess:number;noticeId:string;message:string};
export function SocialTextLimitMessages({warnings}:{warnings:SocialTextWarning[]}){
 if(!warnings.length)return null;
 const groups=new Map<string,SocialTextWarning[]>();
 for(const warning of warnings)groups.set(warning.message,[...(groups.get(warning.message)||[]),warning]);
 return <section className="b-social-notice b-social-text-limit-messages" data-tone="danger" role="alert" aria-label="Ограничения длины текста">{[...groups].map(([message,accounts])=>
  <p key={accounts[0].clientId}>{accounts.reduceRight<React.ReactNode>((text,w)=><span key={w.clientId} id={w.noticeId}>{text}</span>,message)}</p>
 )}</section>;
}
export function SocialTextCounter({count,limit,range}:{count:number;limit?:number;excess:number;range?:[number,number]}){
 const interval=range&&range[0]!==range[1]?range.join(' — '):undefined;
 return <span className="b-social-text-counter" aria-label={'Символов: '+count+(limit===undefined?'':' из '+limit)+(interval?'. В совпадающих версиях: '+interval:'')}><SocialToolIcon name="count"/> {interval||count}</span>;
}
