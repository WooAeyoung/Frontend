import type { NutrientResult } from './api'
import './NutrientColumnChart.css'

const STATUS: Record<string, string> = {
    DEFICIENT: '부족', ADEQUATE: '적정', ADEQUATE_NO_UPPER_LIMIT : '적정', CAUTION: '주의', EXCESS: '과다', NO_STANDARD: '기준 없음'
}

export function percentOfMinimum(nutrient: NutrientResult): number | null {
    if (!nutrient.minimum) return null
    return nutrient.total/nutrient.minimum*100
}

export default function NutrientColumnChart ({nutrients}: {nutrients: NutrientResult[]}) {
    return <div className = "column-chart">{nutrients.map(n => {
        const percent = percentOfMinimum(n)
        return <div className = "column" key = {n.nutrientId}>
            <div className = "column-plot">
                <div className = "target-line"/>
                <div> { percent !== null && percent > 200 && '▲'} {percent === null ? '': `${Math.round(percent)}%`} </div>
                <div className = { `column-bar ${n.status}` } style = {{ height: `${Math.min(percent  ?? 0, 200)/2}%` }}/> 
            </div>
            <div>{n.name} </div>
            <div>{STATUS[n.status] ?? n.status}</div>
        </div>
    })} </div>
}