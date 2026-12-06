import type { NutrientResult } from './api'
import './NutrientColumnChart.css'

const STATUS: Record<string, string> = {
    DEFICIENT: '부족', ADEQUATE: '적정', ADEQUATE_NO_UPPER_LIMIT: '적정', CAUTION: '주의', EXCESS: '과다', NO_STANDARD: '기준 없음'
}

export function percentOfMinimum(nutrient: NutrientResult): number | null {
    if (!nutrient.minimum) return null
    return nutrient.total / nutrient.minimum * 100
}

export default function NutrientColumnChart({ nutrients }: { nutrients: NutrientResult[] }) {
    return (
    <section className="column-chart-wrap">
        <h4 className="column-chart-title">권장량 대비 하루 섭취량</h4>
        <div className="column-chart">
            <div className="column column-axis">
                <div className="column-plot">
                    <div className="target-line" />
                    <div className="base-line" />
                    <span className="target-label">권장량</span>
                </div>
            </div>
            {nutrients.map(n => {
                const percent = percentOfMinimum(n)
                return <div className="column" key={n.nutrientId}>
                    <div className="column-plot">
                        <div className="target-line" />
                        <div className="base-line" />
                        <div> {percent !== null && percent > 200 && '▲'} {percent === null ? '' : `${Math.round(percent)}%`} </div>
                        <div className={`column-bar ${n.status}`} style={{ height: `${Math.min(percent ?? 0, 200) / 2}%` }} />
                    </div>
                    <div className="column-name">{n.name} </div>
                    <div className={`column-status ${n.status}`}>{STATUS[n.status] ?? n.status}</div>
                </div>
            })}
        </div>
        <p className="column-chart-caption">막대 높이 = 하루 섭취량 ÷ 권장량 × 100 · 점선 = 권장량 100% · ▲ = 200% 초과</p>
    </section>
    )
}