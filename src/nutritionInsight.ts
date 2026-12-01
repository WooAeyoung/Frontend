import type { Analysis } from './api'

export function nutritionOneLine(analysis: Analysis, language: 'ko' | 'en' | 'ja' = 'ko'): string {
  const s = analysis.summary
  const ratio = analysis.ratios.calciumPhosphorus
  if (language === 'en') {
    if (s.excess) return `Next step: Reduce or remove products contributing to the ${s.excess} high nutrient result, then analyze again.`
    if (ratio && ['LOW', 'HIGH'].includes(ratio.status)) return 'Next step: Review serving sizes of products containing calcium and phosphorus to bring their ratio into range.'
    if (s.caution) return `Next step: Check the labels and serving sizes for the ${s.caution} nutrient${s.caution === 1 ? '' : 's'} flagged for caution before the next feeding.`
    if (s.deficient) return `Next step: Review food, supplements, and serving sizes for the ${s.deficient} low nutrient result${s.deficient === 1 ? '' : 's'}.`
    if (s.noStandard) return 'What looks good: Confirmed nutrients are within range. Add label information for nutrients without an applicable standard.'
    return 'What looks good: All confirmed nutrients are within range. You can continue with the current feeding combination.'
  }
  if (language === 'ja') {
    if (s.excess) return `改善案：上限を超えた${s.excess}項目に関係する製品を減らすか外し、再分析してください。`
    if (ratio && ['LOW', 'HIGH'].includes(ratio.status)) return '改善案：カルシウムとリンを含む製品の量を確認し、比率を調整してください。'
    if (s.caution) return `改善案：注意が必要な${s.caution}項目について、次の給餌前にラベルと給与量をもう一度確認してください。`
    if (s.deficient) return `改善案：不足している${s.deficient}項目を中心に、フード・サプリの構成と給与量を確認してください。`
    if (s.noStandard) return 'よい点：確認できた栄養素は基準範囲内です。基準のない成分はラベル情報を補ってください。'
    return 'よい点：確認できた栄養素はすべて基準範囲内です。現在の組み合わせを続けられます。'
  }
  if (s.excess) return `개선 방향: 과다 판정 ${s.excess}개 성분의 급여량을 먼저 줄이거나 제외한 뒤 다시 확인해 주세요.`
  if (ratio && ['LOW', 'HIGH'].includes(ratio.status)) return '개선 방향: 칼슘·인 비율을 조정할 수 있도록 해당 성분이 포함된 제품의 급여량을 확인해 주세요.'
  if (s.caution) return `개선 방향: 주의 성분 ${s.caution}개는 다음 급여 전 라벨과 급여량을 한 번 더 확인해 주세요.`
  if (s.deficient) return `개선 방향: 부족 성분 ${s.deficient}개를 중심으로 사료·영양제 구성과 급여량을 검토해 주세요.`
  if (s.noStandard) return '잘된 점: 확인 가능한 성분은 기준 범위에 있으며, 기준이 없는 성분은 라벨 정보를 보완해 주세요.'
  return '잘된 점: 확인된 영양성분이 모두 기준 범위에 있어 현재 급여 조합을 안정적으로 유지하고 있어요.'
}
