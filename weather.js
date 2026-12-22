// Open-Meteo model-derived current conditions and 7-day forecast, in Fahrenheit.
const WX_CACHE = "family-weather-v1";
let wxRequest = null;
function weatherLabel(code, day=true) {
  const c=Number(code);
  if(c===0)return {cond:"Clear",emoji:day?"☀️":"🌙"};
  if(c===1)return {cond:"Mainly clear",emoji:day?"🌤️":"🌙"};
  if(c===2)return {cond:"Partly cloudy",emoji:"⛅"};
  if(c===3)return {cond:"Overcast",emoji:"☁️"};
  if([45,48].includes(c))return {cond:"Fog",emoji:"🌫️"};
  if([51,53,55,56,57].includes(c))return {cond:"Drizzle",emoji:"🌦️"};
  if([61,63,65,66,67,80,81,82].includes(c))return {cond:"Rain",emoji:"🌧️"};
  if([71,73,75,77,85,86].includes(c))return {cond:"Snow",emoji:"🌨️"};
  if([95,96,99].includes(c))return {cond:"Thunderstorms",emoji:"⛈️"};
  return {cond:"Conditions unavailable",emoji:"🌡️"};
}
function cachedWeather(){
  try {const c=JSON.parse(localStorage.getItem(WX_CACHE)); return c&&c.current&&Array.isArray(c.days)&&c.days.length===7?c:null;} catch {return null;}
}
async function getWeather(force=false){
  const cache=cachedWeather();
  if(!force&&cache&&Date.now()-cache.at<28*60*1000)return cache;
  if(wxRequest)return wxRequest;
  wxRequest=(async()=>{
    const {latitude,longitude,timezone}=FAMILY_CONFIG.weather;
    const url=new URL("https://api.open-meteo.com/v1/forecast");
    url.search=new URLSearchParams({latitude,longitude,timezone,
      current:"temperature_2m,weather_code,is_day",
      daily:"temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max",
      temperature_unit:"fahrenheit",forecast_days:"7"});
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    let res;try {res=await fetch(url,{signal:controller.signal})} finally {clearTimeout(timeout)}
    if(!res.ok)throw new Error("Weather request failed");
    const w=await res.json(),c=w.current,d=w.daily;
    if(!Number.isFinite(c?.temperature_2m)||!Number.isFinite(c.weather_code)||d?.time?.length!==7)throw new Error("Incomplete weather");
    const days=d.time.map((date,i)=>{
      const dt=new Date(date+"T12:00:00");
      const hi=d.temperature_2m_max[i],lo=d.temperature_2m_min[i];
      if(!Number.isFinite(hi)||!Number.isFinite(lo)||!Number.isFinite(d.weather_code[i]))throw new Error("Incomplete forecast");
      return {d:dt.toLocaleDateString("en-US",{weekday:"short"}),date:dt.toLocaleDateString("en-US",{month:"short",day:"numeric"}),hi,lo,rain:d.precipitation_probability_max?.[i]??null,...weatherLabel(d.weather_code[i])};
    });
    const result={at:Date.now(),current:{temp:c.temperature_2m,hi:days[0].hi,lo:days[0].lo,...weatherLabel(c.weather_code,c.is_day===1)},days};
    try {localStorage.setItem(WX_CACHE,JSON.stringify(result))} catch {}
    return result;
  })();
  try{return await wxRequest}finally{wxRequest=null}
}
function displayCurrent(w,stale=false){
  draw(w.current);
  // Provider attribution is available on the expanded forecast.
  if(stale){
    const note=document.createElement("div");note.className="wx-source";
    note.textContent="Saved weather";
    $("wx").append(note);
  }
}
async function weather(){
  const c=cachedWeather();
  if(c)displayCurrent(c,Date.now()-c.at>=28*60*1000);
  try {displayCurrent(await getWeather())}
  catch(e){if(c)displayCurrent(c,true);else $("wx").textContent="Weather unavailable. Will retry."}
}
async function weekly(){
  const c=cachedWeather();
  if(c)drawWeek(c.days);else $("wxDays").innerHTML='<div class="mut">Loading the week…</div>';
  const title=$("wxHead").querySelector(".ttl");
  title.textContent="This Week's Weather";
  try{drawWeek((await getWeather()).days)}
  catch(e){if(c){title.textContent="This Week's Weather · saved forecast";drawWeek(c.days)}else $("wxDays").innerHTML='<div class="mut">Could not load the forecast. Go back and try again.</div>'}
}
