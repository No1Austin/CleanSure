import './profile-rating.css';
export function ratingValue(r){return Number(r?.average_rating||0)}
export default function ProfileRating({rating:r,detail=false}){
 const avg=ratingValue(r), count=Number(r?.review_count||0);
 return <div className="cs-reputation"><div className="cs-reputation-line"><span className="cs-reputation-stars" aria-hidden="true">★★★★★<span style={{width:`${avg/5*100}%`}}>★★★★★</span></span><strong>{count?`${avg.toFixed(2)} / 5`:'Not yet rated'}</strong><small>({count} reviews)</small></div>{detail&&<><p>{r?.completed_jobs||0} completed jobs · {r?.five_star_count||0} five-star reviews</p>{[5,4,3,2,1].map(n=><div className="cs-reputation-bar" key={n}><span>{n} ★</span><progress max={count||1} value={Number(r?.breakdown?.[n]||0)}/><span>{r?.breakdown?.[n]||0}</span></div>)}</>}</div>
}
