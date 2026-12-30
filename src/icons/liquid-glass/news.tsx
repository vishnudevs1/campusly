import * as React from "react";
import type { SVGProps } from "react";
import { Ref, forwardRef } from "react";
interface SVGRProps {
  title?: string;
  titleId?: string;
}
const LgNews = ({
  title,
  titleId,
  ...props
}: SVGProps<SVGSVGElement> & SVGRProps, ref: Ref<SVGSVGElement>) => <svg xmlns="http://www.w3.org/2000/svg" xmlSpace="preserve" baseProfile="basic" viewBox="0 0 24 24" ref={ref} aria-labelledby={titleId} {...props}>{title ? <title id={titleId}>{title}</title> : null}<linearGradient id="news-a" x1={2.525} x2={20.061} y1={4.232} y2={21.768} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.6
    }} /><stop offset={1} style={{
      stopColor: "currentColor",
      stopOpacity: 0.3
    }} /></linearGradient><path d="M20 7h-2V6a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h15a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2" style={{
    fill: "url(#news-a)"
  }} /><linearGradient id="news-b" x1={2} x2={22} y1={12} y2={12} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.6
    }} /><stop offset={0.493} style={{
      stopColor: "currentColor",
      stopOpacity: 0
    }} /><stop offset={0.997} style={{
      stopColor: "currentColor",
      stopOpacity: 0.3
    }} /></linearGradient><path d="M15 3.5c1.379 0 2.5 1.121 2.5 2.5v1.5H20c.827 0 1.5.673 1.5 1.5v10c0 .827-.673 1.5-1.5 1.5H5A2.503 2.503 0 0 1 2.5 18V6c0-1.379 1.121-2.5 2.5-2.5zm0-.5H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h15a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2V6a3 3 0 0 0-3-3" style={{
    fill: "url(#news-b)"
  }} /><linearGradient id="news-c" x1={7.293} x2={12.707} y1={10.293} y2={15.707} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.7
    }} /><stop offset={0.519} style={{
      stopColor: "currentColor",
      stopOpacity: 0.45
    }} /><stop offset={1} style={{
      stopColor: "currentColor",
      stopOpacity: 0.55
    }} /></linearGradient><path d="M14 14H6a1 1 0 0 1 0-2h8a1 1 0 0 1 0 2" style={{
    fill: "url(#news-c)"
  }} /><linearGradient id="news-d" x1={7.293} x2={12.707} y1={14.293} y2={19.707} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.7
    }} /><stop offset={0.519} style={{
      stopColor: "currentColor",
      stopOpacity: 0.45
    }} /><stop offset={1} style={{
      stopColor: "currentColor",
      stopOpacity: 0.55
    }} /></linearGradient><path d="M14 18H6a1 1 0 0 1 0-2h8a1 1 0 0 1 0 2" style={{
    fill: "url(#news-d)"
  }} /><linearGradient id="news-e" x1={7.189} x2={12.811} y1={5.689} y2={11.311} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.7
    }} /><stop offset={0.519} style={{
      stopColor: "currentColor",
      stopOpacity: 0.45
    }} /><stop offset={1} style={{
      stopColor: "currentColor",
      stopOpacity: 0.55
    }} /></linearGradient><path d="M13.5 7h-7a1.5 1.5 0 0 0 0 3h7a1.5 1.5 0 0 0 0-3" style={{
    fill: "url(#news-e)"
  }} /><linearGradient id="news-f" x1={15.5} x2={23.914} y1={9.5} y2={17.914} gradientUnits="userSpaceOnUse"><stop offset={0} style={{
      stopColor: "currentColor",
      stopOpacity: 0.7
    }} /><stop offset={0.519} style={{
      stopColor: "currentColor",
      stopOpacity: 0.45
    }} /><stop offset={1} style={{
      stopColor: "currentColor",
      stopOpacity: 0.55
    }} /></linearGradient><path d="M20 7h-2v12a2 2 0 1 0 4 0V9a2 2 0 0 0-2-2" style={{
    fill: "url(#news-f)"
  }} /></svg>;
const ForwardRef = forwardRef(LgNews);
export default ForwardRef;