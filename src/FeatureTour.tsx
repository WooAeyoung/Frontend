import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Settings2, Volume2, VolumeX, X } from 'lucide-react'
import type { Page } from './Home'
import { speakNarration, cancelPendingNarration } from './openSourceTts'
import './feature-tour.css'

const STORAGE_KEY = 'wooaeyoung.feature-tour.v2'
const CHARACTER_KEY = 'wooaeyoung.feature-tour.character'
const VOICE_ENABLED_KEY = 'wooaeyoung.feature-tour.voice'
// Stage budgets total 210 seconds. Analysis may wait longer for its response.
const AUTO_STAGE_SECONDS = [18, 10, 8, 16, 18, 20, 12, 25, 14, 14, 14, 10, 10, 6, 6, 5, 4]
const SHORT_NARRATION = {
  ko: ['먹는 것부터 건강 기록까지 함께 둘러봐요.', '여기서 편한 언어를 선택해요.', '상단 메뉴에서 원하는 기능을 열어요.', '서비스의 원칙과 분석 기준을 소개해요.', '반려동물의 이름과 나이, 체중을 입력해요.', '제품의 하루 급여량과 영양성분을 입력해요.', '준비되면 분석을 시작하고 결과를 기다려요.', '적정, 부족, 과다를 비교하고 그래프와 요약을 확인해요. 예시 수치는 실제 급여 권장이 아니에요.', '프로필과 제품, 결과를 함께 확인해요.', '반려동물별로 오늘 상태와 기록을 살펴봐요.', '저장한 리포트를 열거나 파일을 불러와요.', '궁금한 단어를 검색해 안내를 찾아요.', '분류와 질문을 골라 이용 방법을 확인해요.', '이 친구는 마우스를 바라봐요.', '가까운 동물병원을 찾아요.', '자비스에게 물어보세요.', '함께해 주셔서 고마워요. 시연을 마치겠습니다.'],
  en: ['Explore nutrition and care with us.', 'Choose your language here.', 'Open features from the top menu.', 'Learn about our principles and standards.', 'Enter your pet’s name, age, and weight.', 'Add daily portions and label nutrients.', 'Start the analysis and wait for the result.', 'Compare nutrient levels and review the chart and summary. Sample values are for demonstration.', 'Review profiles, products, and results.', 'Check wellbeing and records for each pet.', 'Open saved reports or import a file.', 'Search for a topic to find help.', 'Choose a category and question.', 'This friend follows your cursor.', 'Find nearby veterinary clinics.', 'Ask JARVIS for help.', 'Thanks for joining us. This concludes our demonstration.'],
  ja: ['食事から健康記録まで一緒に見てみましょう。', 'ここで言語を選べます。', '上のメニューから機能を開けます。', 'サービスの方針と栄養基準を紹介します。', 'ペットの名前、年齢、体重を入力します。', '一日の給与量と栄養成分を入力します。', '分析を始め、結果を待ちます。', '栄養状態、グラフ、要約を確認します。サンプル値は実際の給与推奨ではありません。', 'プロフィール、製品、結果を確認します。', 'ペットごとの体調と記録を確認します。', '保存したレポートやファイルを開けます。', '知りたい言葉で検索できます。', '分類と質問を選んで確認します。', 'この仲間はカーソルを見つめます。', '近くの動物病院を探します。', 'ジャービスに聞いてみましょう。', 'ありがとうございました。これでデモを終わります。'],
}

type TourStep = {
  page: Page
  targetId: string
  selector: string
  eyebrow: string
  title: string
  description: string
  scanPage?: boolean
  lockScroll?: boolean
  coach?: string
}

type TourLanguage = 'ko' | 'en' | 'ja'
type NarratorCharacter = 'dog' | 'cat'
type TourCopy = { steps: Omit<TourStep, 'page' | 'targetId' | 'selector' | 'scanPage' | 'lockScroll'>[]; label: string; move: string; moveAria: string; close: string; interaction: string; skip: string; finish: string; previous: string; next: string; previousAria: string; settings: string; progress: (current: number, total: number) => string }

const TOUR_COPY: Record<Exclude<TourLanguage, 'ko'>, TourCopy> = {
  en: {
    steps: [
      { eyebrow: 'Home', title: 'See the whole care journey at a glance', description: 'Scroll through the home page to explore the journey from your pet’s profile to nutrition analysis and daily records.' },
      { eyebrow: 'Language', title: 'Choose the language you prefer', description: 'This step switches the language menu to English and Japanese, then back to your starting language. Choose a language yourself to stop the demo.' },
      { eyebrow: 'Main menu', title: 'Go straight to the feature you need', description: 'Open Home, About Us, Nutrition analysis, Pet records, or Support whenever you need them.' },
      { eyebrow: 'About Us', title: 'Learn about our standards and principles', description: 'See how Wooaeyoung organizes nutrition information and helps you understand results with care.' },
      { eyebrow: 'Nutrition analysis · Profile', title: 'Start with your pet’s profile', description: 'Choose dog or cat, enter age and weight, then save the profile. The guide character can follow the selected species.' },
      { eyebrow: 'Nutrition analysis · Products', title: 'Add food and supplements', description: 'Enter a product and its label values, or use the label scan draft and confirm the extracted values before saving.' },
      { eyebrow: 'Nutrition analysis · Run', title: 'Start the analysis when you are ready', description: 'The button becomes available after required information is complete. Auto play runs the analysis once when required information is complete, then shows the results.' },
      { eyebrow: 'Nutrition analysis · Results', title: 'Read only results that were actually calculated', description: 'If an analysis exists, review its status counts, priority nutrients, charts, and one-line summary. If it has not run, no nutrient result is shown yet.' },
      { eyebrow: 'Nutrition analysis', title: 'Review the full daily nutrition picture', description: 'Add your pet’s profile and food or supplements to compare nutrient levels, review charts, and see a concise next step.' },
      { eyebrow: 'Pet records', title: 'Keep analysis and daily care together', description: 'Review today’s wellbeing, nutrition records, health trends, and records for each pet.' },
      { eyebrow: 'Import and manage records', title: 'Bring in reports and manage saved records', description: 'Use “Import JSON/PDF” in Nutrition records to bring in a report. Find delete options under More or Profile settings. The tour previews these controls without deleting anything.' },
      { eyebrow: 'Search the care guide', title: 'Find answers to your questions', description: 'Enter a keyword in Support search to find relevant help articles.' },
      { eyebrow: 'Support', title: 'Find service and health guidance', description: 'Browse search, help categories, and question lists, then open the guidance you need.' },
      { eyebrow: 'Care companion', title: 'A little friend to look around with', description: 'Find this companion below Support. It watches your cursor and rests when you pause, then wakes when you return.' },
      { eyebrow: 'Find a veterinarian', title: 'Look for nearby veterinary clinics', description: 'Allow location access to find nearby clinics. Your location is used only to search for clinics.' },
      { eyebrow: 'JARVIS', title: 'Ask about your pet’s results', description: 'JARVIS can summarize available analyses and explain nutrients. Open it with the JARVIS button at the bottom of any page.' },
      { eyebrow: 'On-screen pet', title: 'Meet your little companion around the site', description: 'During the tour, this guide takes the place of the roaming pet. When the tour ends, the pet and its walking controls return.' },
    ],
    label: 'Feature tour', move: 'Feature tour · Move', moveAria: 'Move the tour card. Use arrow keys to move and Home to reset.', close: 'Close feature tour', interaction: 'Try the highlighted control to continue.', skip: 'Skip tour', finish: 'Finish tour', previous: 'Previous', next: 'Next', previousAria: 'Previous feature', settings: 'Guide settings', progress: (current, total) => `Step ${current} of ${total}`,
  },
  ja: {
    steps: [
      { eyebrow: 'ホーム', title: 'ウエヨンのケアの流れをひと目で', description: 'ホーム画面をスクロールして、ペットのプロフィール入力から栄養分析、日々の記録までをご覧ください。' },
      { eyebrow: '言語設定', title: '使いやすい言語に切り替え', description: '言語メニューが英語・日本語に切り替わり、元の言語に戻る様子を表示します。自分で言語を選ぶと自動表示が止まります。' },
      { eyebrow: 'メインメニュー', title: '必要な機能へすぐに移動', description: 'ホーム、About Us、栄養分析、ペットの記録、サポートをいつでも開けます。' },
      { eyebrow: 'About Us', title: '分析基準とサービスの方針', description: 'ウエヨンが栄養情報をどのような基準で整理し、結果を理解するお手伝いをしているかをご紹介します。' },
      { eyebrow: '栄養分析 · プロフィール', title: 'まずペットのプロフィールを登録', description: '犬・猫を選び、年齢と体重を入力して保存します。案内キャラクターは選んだ種類に合わせられます。' },
      { eyebrow: '栄養分析 · 製品', title: 'フードやサプリを追加', description: '製品とラベルの値を入力するか、ラベル読み取りの下書きを確認して保存します。' },
      { eyebrow: '栄養分析 · 分析', title: '準備ができたら分析を開始', description: '必要項目を入力するとボタンが有効になります。自動進行では必要項目がそろうと一度分析し、完了後に結果を表示します。' },
      { eyebrow: '栄養分析 · 結果', title: '実際に計算された結果を確認', description: '分析済みなら判定数、優先項目、グラフ、要約を確認できます。まだ分析していない場合、判定結果は表示されません。' },
      { eyebrow: '栄養分析', title: '一日の栄養をまとめて確認', description: 'ペットのプロフィールとフード・サプリを入力し、栄養状態やグラフ、次の確認事項を一画面で見られます。' },
      { eyebrow: 'ペットの記録', title: '分析と毎日のケアをまとめて管理', description: '今日の体調、栄養記録、健康の推移、ほかのペットの記録を確認できます。' },
      { eyebrow: '記録の取り込み・管理', title: 'レポートを取り込み、記録を管理', description: '栄養記録の「JSON/PDFを読み込む」からレポートを取り込めます。「その他」やプロフィール管理から削除メニューを確認できます。この案内では削除を実行しません。' },
      { eyebrow: 'ケアガイドを検索', title: '知りたいことをすぐに検索', description: 'サポートの検索欄にキーワードを入力すると、関連するヘルプを探せます。' },
      { eyebrow: 'サポート', title: '使い方や健康に関する案内を探す', description: '検索、ヘルプの分類、質問一覧から必要な案内を選べます。' },
      { eyebrow: 'ケアの仲間', title: '一緒に見てくれる小さな友だち', description: 'サポートの下にいる仲間です。カーソルを目で追い、操作が止まると休み、再び使うと目を覚まします。' },
      { eyebrow: '動物病院を探す', title: '近くの動物病院を確認', description: '位置情報を許可すると、現在地の近くにある病院を探せます。位置情報は病院検索にのみ使用します。' },
      { eyebrow: 'JARVIS', title: 'ペットの分析結果について質問', description: 'JARVISは分析結果の要約や栄養素の説明をお手伝いします。各ページ下部のJARVISボタンから開けます。' },
      { eyebrow: '画面のペット', title: '画面を一緒に歩く小さな友だち', description: '案内中は、画面を歩くペットの代わりにこのキャラクターが表示されます。案内が終わると、いつものペットと歩行設定が戻ります。' },
    ],
    label: '機能案内', move: '機能案内 · 移動', moveAria: '案内カードを移動します。矢印キーで移動、Homeキーで位置をリセットします。', close: '機能案内を閉じる', interaction: 'ハイライトされた機能を操作してみましょう。', skip: 'スキップ', finish: '案内を終了', previous: '戻る', next: '次へ', previousAria: '前の機能', settings: '案内の設定', progress: (current, total) => `${total}段階中 ${current}段階目`,
  },
}

const STEPS: TourStep[] = [
  { page: 'home', targetId: 'home-story', selector: '.story-stage', eyebrow: '홈', title: '우애영의 돌봄 흐름을 한눈에', description: '첫 화면을 천천히 내려보면 반려동물 정보 입력부터 영양 분석, 기록 관리까지 전체 이용 흐름을 이야기처럼 살펴볼 수 있어요.', coach: '화면을 따라 아래로 이동하며 전체 흐름을 살펴볼게요.', scanPage: true },
  { page: 'home', targetId: 'language-menu', selector: '.language-selector', eyebrow: '언어 설정', title: '편한 언어로 바꿔서 이용하기', description: '이 단계에서는 언어 메뉴가 영어와 일본어로 바뀌었다가 원래 언어로 돌아오는 모습을 보여드려요. 직접 선택하시면 자동 시연은 멈춰요.', coach: '위쪽 언어 선택 메뉴가 자동으로 바뀌는 걸 확인해 보세요.' },
  { page: 'home', targetId: 'main-navigation', selector: '.site-h nav', eyebrow: '전체 메뉴', title: '필요한 기능으로 바로 이동', description: '홈, 우애영 소개, 영양제 분석, 반려동물 기록, 고객센터를 언제든 바로 열 수 있어요.', coach: '강조된 메뉴를 직접 눌러도 둘러보기는 해당 기능으로 이어져요.' },
  { page: 'about', targetId: 'about-content', selector: '.about-page', eyebrow: 'About Us', title: '분석 기준과 서비스 원칙', description: '우애영이 어떤 기준으로 영양 정보를 정리하고, 보호자가 결과를 안전하게 활용하도록 돕는지 확인할 수 있어요.', coach: '위에서 아래로 이동하면서 서비스 원칙과 분석 기준을 볼게요.', scanPage: true },
  { page: 'analysis', targetId: 'pet-profile', selector: '.analysis-page .profile-panel', eyebrow: '영양 분석 · 프로필', title: '반려동물 정보를 먼저 등록해요', description: '강아지·고양이와 나이, 체중을 입력하고 프로필을 저장해요. 안내 캐릭터도 선택한 종에 맞출 수 있어요.', coach: '프로필의 종 선택과 저장 위치를 확인해 보세요.' },
  { page: 'analysis', targetId: 'product-entry', selector: '.analysis-page .manual-panel', eyebrow: '영양 분석 · 제품 입력', title: '먹는 사료와 영양제를 더해요', description: '제품과 라벨의 영양값을 직접 입력하거나 사진에서 초안을 추출할 수 있어요. 추출된 값은 확인한 뒤 저장해요.', coach: '제품명, 하루 급여량, 라벨 값과 사진 초안 입력 위치를 살펴볼게요.', scanPage: true },
  { page: 'analysis', targetId: 'analysis-run', selector: '.analysis-page .analysis-action button', eyebrow: '영양 분석 · 분석 시작', title: '준비가 되면 분석을 시작해요', description: '필수 정보가 갖춰지면 분석 버튼이 활성화돼요. 자동 진행을 켜면 실제 분석을 한 번 실행하고 완료 후 결과를 보여드려요.', coach: '필수 정보와 실행 버튼의 상태를 확인해 보세요.' },
  { page: 'analysis', targetId: 'analysis-result', selector: '.analysis-page .result-panel, .analysis-page .result-placeholder', eyebrow: '영양 분석 · 결과', title: '실제로 계산된 결과만 확인해요', description: '분석을 마쳤다면 판정 수, 먼저 볼 성분, 그래프와 한 줄 요약을 확인할 수 있어요. 아직 분석 전이라면 결과가 없다고 안내해요.', coach: '분석 상태에 맞는 결과 안내를 보여드릴게요.' },
  { page: 'analysis', targetId: 'analysis-result', selector: '.analysis-page .result-panel, .analysis-page .result-placeholder', eyebrow: '영양제 분석', title: '급여 내용을 모아 맞춤 분석', description: '반려동물 정보와 사료·영양제를 입력하면 영양소별 적정·부족·주의·과다 상태와 다음 행동을 한 화면에서 확인할 수 있어요.', coach: '분석 결과를 한 화면에서 살펴볼게요.' },
  { page: 'records', targetId: 'records-page', selector: '.records-page', eyebrow: '반려동물 기록', title: '분석과 일상 기록을 이어서 관리', description: '오늘 상태, 영양 기록, 건강 추이와 다른 반려동물을 순서대로 반복해서 보여드려요.', coach: '오늘 관리부터 건강 변화까지 화면과 기록을 차례로 보여드릴게요.', scanPage: true },
  { page: 'records', targetId: 'records-workspace', selector: '.records-workspace, .records-empty', eyebrow: '기록 가져오기·관리', title: '외부 리포트를 가져오고 안전하게 정리', description: '영양 기록의 “JSON/PDF 파일 불러오기”로 다른 곳에서 저장한 리포트를 가져올 수 있어요. 더보기와 프로필 관리에서 삭제 메뉴를 찾을 수 있으며, 둘러보기에서는 위치만 보여주고 실제 삭제는 실행하지 않아요.', coach: '가져오기와 삭제 메뉴 위치를 짚어드릴게요. 실제 삭제는 하지 않아요.' },
  { page: 'support', targetId: 'support-search', selector: '.support-library-head', eyebrow: '돌봄 가이드 검색', title: '모르는 내용을 바로 검색', description: '“잘 모르겠는 부분부터 차근히 살펴보세요.” 아래의 고객센터 검색창에 궁금한 단어를 입력하면 관련 도움말을 바로 찾을 수 있어요.', coach: '검색창에 예시 질문을 입력하고 결과를 보여드릴게요.' },
  { page: 'support', targetId: 'support-guides', selector: '.support-library-main', eyebrow: '고객센터', title: '사용법과 건강 안내를 빠르게 찾기', description: '검색, 도움말 분류, 질문 목록을 한 화면에서 살펴보고 원하는 안내를 선택할 수 있어요.', coach: '도움말 분류와 질문을 차례로 열어볼게요.' },
  { page: 'support', targetId: 'support-companion', selector: '.support-page .pet-companion', eyebrow: '돌봄 친구', title: '같이 살펴보는 작은 안내 친구', description: '고객센터 아래쪽에 있는 “같이 볼까요?” 친구예요. 마우스를 바라보고, 잠시 움직임이 없으면 편안하게 쉬다가 다시 이용하면 깨어나요.', coach: '작은 친구가 쉬고 깨어나는 모습을 살펴보세요.' },
  { page: 'support', targetId: 'nearby-vets', selector: '#nearby-vets', eyebrow: '동물병원 찾기', title: '필요할 때 가까운 병원 확인', description: '위치 권한을 허용하면 현재 위치를 기준으로 가까운 동물병원을 찾을 수 있어요. 위치는 병원 검색에만 사용돼요.', coach: '병원 찾기 버튼을 눌러 지도와 주변 병원 목록을 확인해 볼게요.' },
  { page: 'support', targetId: 'jarvis-toggle', selector: '.jarvis-toggle', eyebrow: 'JARVIS', title: '궁금한 내용을 바로 물어보세요', description: '저장된 분석과 기록을 바탕으로 요약과 성분 설명을 도와드려요. 화면 아래 JARVIS 버튼은 어느 페이지에서든 열 수 있어요.', coach: '자비스를 열어 질문 예시와 답변을 보여드릴게요.' },
  { page: 'support', targetId: 'roaming-pet', selector: '.roaming-pet', eyebrow: '화면 속 반려견', title: '함께 다니는 작은 친구', description: '둘러보는 동안에는 안내 캐릭터가 기존 펫을 대신해요. 안내가 끝나면 평소의 펫과 걷기 설정이 다시 나타나요.', coach: '둘러보기 중에는 안내 캐릭터 하나만 표시해요.' },
]

const NARRATOR_COPY = {
  ko: {
    dog: '강아지 안내 친구', cat: '고양이 안내 친구', choose: '말하는 친구',
    voice: (_index: number) => `목소리 1`, chorus: '안내 목소리',
    greeting: (character: NarratorCharacter) => `안녕하세요, 기능을 안내할 ${character === 'dog' ? '몽이' : '하루'}예요.`,
    turnOn: '안내 음성 켜기', turnOff: '안내 음성 끄기',
  },
  en: {
    dog: 'Dog guide', cat: 'Cat guide', choose: 'Speaking character',
    voice: (_index: number) => `Voice 1`, chorus: 'Guide voice',
    greeting: (character: NarratorCharacter) => `Hello, I’m ${character === 'dog' ? 'Mongi' : 'Haru'}, your guide.`,
    turnOn: 'Turn narration on', turnOff: 'Turn narration off',
  },
  ja: {
    dog: '犬のガイド', cat: '猫のガイド', choose: '案内キャラクター',
    voice: (_index: number) => `声 1`, chorus: '案内の声',
    greeting: (character: NarratorCharacter) => `こんにちは、案内を担当する${character === 'dog' ? 'モンイ' : 'ハル'}です。`,
    turnOn: '音声案内をオン', turnOff: '音声案内をオフ',
  },
} satisfies Record<TourLanguage, {
  dog: string; cat: string; choose: string; voice: (_index: number) => string; chorus: string
  greeting: (character: NarratorCharacter) => string; turnOn: string; turnOff: string
}>

type Rect = { top: number; left: number; width: number; height: number }



export default function FeatureTour({ onNavigate, onLanguageChange, requestKey, currentPage, language = 'ko' }: { onNavigate: (page: Page) => void; onLanguageChange: (language: TourLanguage, persist?: boolean) => void; requestKey: number; currentPage: Page; language?: TourLanguage }) {
  const navigateRef = useRef(onNavigate)
  navigateRef.current = onNavigate
  const [active, setActive] = useState(false)
  const [autoAdvance, setAutoAdvance] = useState(false)
  const autoAnalysisStarted = useRef(false)
  const [index, setIndex] = useState(0)
  const [pausedStep, setPausedStep] = useState<number | null>(null)
  const paused = pausedStep === index
  const [character, setCharacter] = useState<NarratorCharacter>(() => {
    try { return localStorage.getItem(CHARACTER_KEY) === 'cat' ? 'cat' : 'dog' } catch { return 'dog' }
  })
  useEffect(() => {
    const syncCharacter = (event: Event) => {
      const species = (event as CustomEvent<'DOG' | 'CAT'>).detail
      const next: NarratorCharacter = species === 'CAT' ? 'cat' : 'dog'
      setCharacter(next)
      try { localStorage.setItem(CHARACTER_KEY, next) } catch { /* storage can be unavailable */ }
    }
    window.addEventListener('wooaeyoung:tour-species', syncCharacter)
    return () => window.removeEventListener('wooaeyoung:tour-species', syncCharacter)
  }, [])
  const [voiceEnabled, setVoiceEnabled] = useState(() => {
    try { return localStorage.getItem(VOICE_ENABLED_KEY) === 'on' } catch { return false }
  })
  const [arrived, setArrived] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [happy, setHappy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceLoading, setVoiceLoading] = useState(false)
  const [voiceError, setVoiceError] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rect, setRect] = useState<Rect | null>(null)
  const [jarvisOpen, setJarvisOpen] = useState(false)
  useEffect(() => {
    const update = (event: Event) => setJarvisOpen((event as CustomEvent<boolean>).detail)
    window.addEventListener('wooaeyoung:jarvis-visibility', update)
    return () => window.removeEventListener('wooaeyoung:jarvis-visibility', update)
  }, [])
  const guideRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const targetRef = useRef<HTMLElement | null>(null)
  const targetObserverRef = useRef<ResizeObserver | null>(null)
  const targetTrackingReady = useRef(false)
  const [position, setPosition] = useState<{ left: number; top: number; side: 'left' | 'right' | 'above' | 'below' } | null>(null)
  const languageRef = useRef(language)
  languageRef.current = language
  const languageDemoTimers = useRef<number[]>([])
  const measureTarget = useCallback((element: HTMLElement) => {
    const bounds = element.getBoundingClientRect()
    const margin = 16
    const top = Math.max(margin, bounds.top - 8)
    const left = Math.max(margin, bounds.left - 8)
    const right = Math.min(window.innerWidth - margin, bounds.right + 8)
    const bottom = Math.min(window.innerHeight - margin, bounds.bottom + 8)
    const width = Math.max(0, right - left)
    const height = Math.max(0, bottom - top)
    setRect(previous => previous?.top === top && previous.left === left && previous.width === width && previous.height === height ? previous : { top, left, width, height })
  }, [])

  useEffect(() => {
    document.body.classList.toggle('feature-tour-active', active)
    window.dispatchEvent(new CustomEvent('wooaeyoung:feature-tour-active', { detail: active }))
    return () => {
      document.body.classList.remove('feature-tour-active')
      window.dispatchEvent(new CustomEvent('wooaeyoung:feature-tour-active', { detail: false }))
    }
  }, [active])

  const clearLanguageDemo = useCallback(() => {
    languageDemoTimers.current.forEach(timer => window.clearTimeout(timer))
    languageDemoTimers.current = []
  }, [])

  const startLanguageDemo = useCallback(() => {
    clearLanguageDemo()
    const advanceLanguage = () => {
      const nextLanguage: TourLanguage = languageRef.current === 'ko'
        ? 'en'
        : languageRef.current === 'en'
          ? 'ja'
          : 'ko'
      onLanguageChange(nextLanguage, false)
    }
    advanceLanguage()
    languageDemoTimers.current = [window.setInterval(advanceLanguage, 2_000)]
  }, [clearLanguageDemo, onLanguageChange])

  const music = useRef<HTMLAudioElement | null>(null)
  const step = language === 'ko' ? STEPS[index] : { ...STEPS[index], ...TOUR_COPY[language].steps[index] }
  const copy: TourCopy = language === 'ko' ? {
    steps: STEPS.map(({ page: _page, targetId: _targetId, selector: _selector, scanPage: _scanPage, lockScroll: _lockScroll, ...copyStep }) => copyStep),
    label: '기능 둘러보기', move: '기능 안내 · 이동', moveAria: '안내 말풍선 이동', close: '기능 안내 닫기', interaction: '강조된 기능을 직접 사용해 보세요.', skip: '건너뛰기', finish: '안내 닫기', previous: '이전', next: '다음', previousAria: '이전 기능', settings: '안내 설정', progress: (current, total) => `${total}단계 중 ${current}단계`,
  } : TOUR_COPY[language]
  const stepRef = useRef(step)
  const narratorCopy = NARRATOR_COPY[language]
  const liveAnalysisElement = step.page === 'analysis' && step.targetId === 'analysis-result'
    ? document.querySelector<HTMLElement>('.analysis-page')
    : null
  const liveAnalysisState = liveAnalysisElement?.dataset.tourState
  const liveAnalysisDescription = step.targetId === 'analysis-result' && step.page === 'analysis'
    ? liveAnalysisState === 'complete'
      ? language === 'en'
        ? `This saved view shows ${liveAnalysisElement?.dataset.low ?? 0} low, ${liveAnalysisElement?.dataset.ok ?? 0} adequate, ${liveAnalysisElement?.dataset.caution ?? 0} caution, and ${liveAnalysisElement?.dataset.high ?? 0} high results. Check the priority list, chart, and one-line summary; this is not a diagnosis.`
        : language === 'ja'
          ? `現在の結果は不足${liveAnalysisElement?.dataset.low ?? 0}件、適正${liveAnalysisElement?.dataset.ok ?? 0}件、注意${liveAnalysisElement?.dataset.caution ?? 0}件、過剰${liveAnalysisElement?.dataset.high ?? 0}件です。優先項目、グラフ、要約を確認してください。診断ではありません。`
          : `현재 결과는 부족 ${liveAnalysisElement?.dataset.low ?? 0}개, 적정 ${liveAnalysisElement?.dataset.ok ?? 0}개, 주의 ${liveAnalysisElement?.dataset.caution ?? 0}개, 과다 ${liveAnalysisElement?.dataset.high ?? 0}개예요. 우선 확인 항목과 그래프, 한 줄 요약을 살펴보세요. 진단 결과는 아니에요.`
      : liveAnalysisState === 'loading'
        ? language === 'en' ? 'The analysis is still running. Wait for it to finish before interpreting any result.' : language === 'ja' ? '分析中です。完了するまで結果を解釈しないでください。' : '분석이 진행 중이에요. 완료될 때까지 결과를 해석하지 말아 주세요.'
        : liveAnalysisState === 'error'
          ? language === 'en' ? 'The analysis could not be completed. Read the visible error and use Try again if it is available.' : language === 'ja' ? '分析を完了できませんでした。表示されたエラーを確認し、再試行ボタンがあれば押してください。' : '분석을 완료하지 못했어요. 화면의 오류 안내를 확인하고 다시 시도 버튼이 있으면 눌러 주세요.'
          : language === 'en' ? 'There is no completed analysis yet, so there are no nutrient judgments to show. Complete the profile and product steps, then start an analysis.' : language === 'ja' ? '完了した分析がないため、栄養素の判定はまだありません。プロフィールと製品を入力して分析を開始してください。' : '완료된 분석이 아직 없어 영양소 판정은 없어요. 프로필과 제품 정보를 입력한 뒤 분석을 시작해 주세요.'
    : step.description
  stepRef.current = { ...step, description: liveAnalysisDescription }

  useEffect(() => {
    if (!active || paused || !voiceEnabled || !arrived) {
      setSpeaking(false)
      setVoiceLoading(false)
      setVoiceError(false)
      return
    }

    let cancelled = false
    let playback: { cancel: () => void; finished: Promise<void> } | undefined
    const languageAtStart = languageRef.current
    const voiceIndex = 0
    const narration = `${index === 0 ? `${NARRATOR_COPY[languageAtStart].greeting(character)} ` : ''}${SHORT_NARRATION[languageAtStart][index]}`
    const finish = () => {
      if (cancelled) return
      setSpeaking(false)
      setVoiceLoading(false)
      if (music.current) music.current.volume = .28
    }
    setSpeaking(false)
    setVoiceLoading(true)
    setVoiceError(false)
    if (music.current) music.current.volume = .07
    void speakNarration(narration, languageAtStart, voiceIndex, false).then(result => {
      if (cancelled) { result.cancel(); return }
      playback = result
      setVoiceLoading(false)
      setSpeaking(true)
      void result.finished.then(finish)
    }).catch(() => {
      if (cancelled) return
      setVoiceLoading(false)
      setVoiceError(true)
      if (music.current) music.current.volume = .28
    })
    return () => {
      cancelled = true
      playback?.cancel()
      cancelPendingNarration()
      setVoiceLoading(false)
      setSpeaking(false)
      if (music.current) music.current.volume = .28
    }
  }, [active, character, index, language, paused, voiceEnabled, arrived])

  useEffect(() => {
    const audio = new Audio('/audio/ordinary-miracle.mp3')
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = .28
    music.current = audio
    const startMusic = () => { void audio.play().catch(() => undefined) }
    window.addEventListener('wooaeyoung:tour-music-start', startMusic)
    return () => {
      window.removeEventListener('wooaeyoung:tour-music-start', startMusic)
      audio.pause()
      music.current = null
    }
  }, [])

  useEffect(() => {
    setArrived(false)
    setDetailsOpen(false)
    if (!active) return
    const timer = window.setTimeout(() => setArrived(true), 550)
    return () => window.clearTimeout(timer)
  }, [active, index])

  useEffect(() => {
    if (!active || !arrived) return
    const target = targetRef.current
    if (!target) return
    const react = () => {
      setHappy(true)
      window.setTimeout(() => setHappy(false), 650)
    }
    target.addEventListener('change', react)
    return () => target.removeEventListener('change', react)
  }, [active, arrived, index])
  useEffect(() => {
    const audio = music.current
    if (!audio) return
    if (!active || step.selector === '.jarvis-toggle') {
      audio.pause()
      return
    }
    const unlock = () => { void audio.play().catch(() => undefined) }
    void audio.play().catch(() => undefined)
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [active, index, step.selector])

  useEffect(() => {
    if (requestKey <= 0) return
    setIndex(0)
    setPausedStep(null)
    setActive(true)
    // 재실행은 기능 안내 버튼의 requestKey가 실제로 바뀔 때만 처리한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  useEffect(() => {
    const followMenu = (event: Event) => {
      if (!active) return
      clearLanguageDemo()
      window.dispatchEvent(new Event('wooaeyoung:pause-tour-demos'))
      const destination = (event as CustomEvent<Page>).detail
      const firstStep = STEPS.findIndex(item => item.page === destination)
      if (firstStep >= 0) setIndex(firstStep)
      setPausedStep(null)
    }
    window.addEventListener('wooaeyoung:tour-page', followMenu)
    return () => window.removeEventListener('wooaeyoung:tour-page', followMenu)
  }, [active, clearLanguageDemo, index])

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return
    const timer = window.setTimeout(() => {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setIndex(0)
        setActive(true)
      }
    }, 1400)
    return () => window.clearTimeout(timer)
    // 첫 방문 자동 안내는 페이지 이동과 무관하게 앱이 열린 뒤 한 번만 예약한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = useCallback(() => {
    clearLanguageDemo()
    window.speechSynthesis?.cancel()
    setSpeaking(false)
    window.dispatchEvent(new CustomEvent('wooaeyoung:cancel-tour-demos'))
    if (music.current) {
      music.current.pause()
      music.current.currentTime = 0
    }
    localStorage.setItem(STORAGE_KEY, 'seen')
    setActive(false)
    setAutoAdvance(false)
    setRect(null)
  }, [clearLanguageDemo])

  useEffect(() => {
    if (!active) return
    const pause = (event: Event) => {
      if (!event.isTrusted) return
      const target = event.target
      if (target instanceof Element && target.closest('.feature-tour-card')) {
        window.dispatchEvent(new Event('wooaeyoung:pause-tour-demos'))
        return
      }
      clearLanguageDemo()
      if (!paused && !step.scanPage) window.scrollTo({ top: window.scrollY, left: window.scrollX, behavior: 'instant' })
      setAutoAdvance(false)
      window.dispatchEvent(new Event('wooaeyoung:pause-tour-demos'))
      setPausedStep(index)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) { pause(event); return }
      if (event.key === 'Escape' && !(event.target instanceof Element && event.target.closest('select'))) close()
      pause(event)
    }
    window.addEventListener('pointerdown', pause, true)

    window.addEventListener('wheel', pause, { capture: true, passive: true })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', pause, true)

      window.removeEventListener('wheel', pause, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [active, clearLanguageDemo, close, index, paused, step.scanPage])

  useLayoutEffect(() => {
    if (!active) return
    if (currentPage !== step.page) {
      navigateRef.current(step.page)
    }
    if (step.targetId === 'language-menu' || step.targetId === 'main-navigation') window.scrollTo({ top: 0, behavior: 'instant' })
    targetRef.current = null
    targetTrackingReady.current = false
    let cancelled = false
    let attempts = 0
    let timer = 0
    let frame = 0

    const locate = () => {
      if (cancelled) return
      const element = document.querySelector<HTMLElement>(`[data-tour-id="${step.targetId}"]`)
      if (!element && attempts++ < 20) {
        timer = window.setTimeout(locate, 80)
        return
      }
      if (!element) return
      targetRef.current = element
      targetObserverRef.current?.observe(element)
      if (element.closest('.feature-tour-guide')) {
        targetTrackingReady.current = true
        measureTarget(element)
        return
      }
      const bounds = element.getBoundingClientRect()
      const isFixed = getComputedStyle(element).position === 'fixed'
      const oversized = bounds.height > window.innerHeight - 120 || bounds.width > window.innerWidth - 32
      const fullyVisible = bounds.top >= 76 && bounds.bottom <= window.innerHeight - 24 && bounds.left >= 8 && bounds.right <= window.innerWidth - 8
      if (oversized && !step.lockScroll && !isFixed) {
        window.scrollTo({ top: Math.max(0, window.scrollY + bounds.top - 100), left: window.scrollX, behavior: 'instant' })
        timer = window.setTimeout(() => {
          if (cancelled) return
          targetTrackingReady.current = true
          measureTarget(element)
        }, 120)
        return
      }
      if (!fullyVisible && !step.lockScroll && !isFixed) element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      if (fullyVisible || step.lockScroll || isFixed) {
        timer = window.setTimeout(() => {
          if (cancelled) return
          targetTrackingReady.current = true
          measureTarget(element)
        }, fullyVisible ? 80 : 120)
        return
      }
      let previous = element.getBoundingClientRect()
      let stableFrames = 0
      const startedAt = performance.now()
      const waitForScroll = () => {
        if (cancelled) return
        const next = element.getBoundingClientRect()
        const moved = Math.abs(next.top - previous.top) + Math.abs(next.left - previous.left)
        stableFrames = moved < .5 ? stableFrames + 1 : 0
        previous = next
        if ((stableFrames >= 4 && performance.now() - startedAt > 300) || performance.now() - startedAt > 2_400) {
          targetTrackingReady.current = true
          measureTarget(element)
          return
        }
        frame = window.requestAnimationFrame(waitForScroll)
      }
      frame = window.requestAnimationFrame(waitForScroll)
    }
    timer = window.setTimeout(locate, 100)
    return () => { cancelled = true; window.clearTimeout(timer); window.cancelAnimationFrame(frame) }
  }, [active, index, step.lockScroll, step.page, step.targetId])

  useLayoutEffect(() => {
    if (!active || !rect || !guideRef.current) return
    const guide = guideRef.current.getBoundingClientRect()
    const panel = jarvisOpen ? document.querySelector('.jarvis-panel')?.getBoundingClientRect() : null
    if (panel) {
      setPosition({ side: 'left', left: Math.max(16, panel.left - guide.width - 16), top: Math.max(16, Math.min(panel.top, window.innerHeight - guide.height - 16)) })
      return
    }
    if (step.targetId === 'roaming-pet') {
      setPosition({ side: 'right', left: 16, top: Math.max(16, window.innerHeight - guide.height - 16) })
      window.requestAnimationFrame(() => { if (targetRef.current) measureTarget(targetRef.current) })
      return
    }
    const gap = 12
    const margin = 16
    const candidates = [
      { side: 'left' as const, left: rect.left - guide.width - gap, top: rect.top + rect.height / 2 - guide.height / 2 },
      { side: 'right' as const, left: rect.left + rect.width + gap, top: rect.top + rect.height / 2 - guide.height / 2 },
      { side: 'above' as const, left: rect.left + rect.width / 2 - guide.width / 2, top: rect.top - guide.height - gap },
      { side: 'below' as const, left: rect.left + rect.width / 2 - guide.width / 2, top: rect.top + rect.height + gap },
    ]
    const fits = candidates.find(candidate => candidate.left >= margin && candidate.top >= margin && candidate.left + guide.width <= window.innerWidth - margin && candidate.top + guide.height <= window.innerHeight - margin)
    const chosen = fits ?? candidates.reduce((best, candidate) => {
      const visibleWidth = Math.max(0, Math.min(candidate.left + guide.width, window.innerWidth - margin) - Math.max(candidate.left, margin))
      const visibleHeight = Math.max(0, Math.min(candidate.top + guide.height, window.innerHeight - margin) - Math.max(candidate.top, margin))
      const bestWidth = Math.max(0, Math.min(best.left + guide.width, window.innerWidth - margin) - Math.max(best.left, margin))
      const bestHeight = Math.max(0, Math.min(best.top + guide.height, window.innerHeight - margin) - Math.max(best.top, margin))
      return visibleWidth * visibleHeight > bestWidth * bestHeight ? candidate : best
    })
    setPosition({
      side: chosen.side,
      left: Math.max(margin, Math.min(chosen.left, window.innerWidth - guide.width - margin)),
      top: Math.max(margin, Math.min(chosen.top, window.innerHeight - guide.height - margin)),
    })
  }, [active, index, rect, settingsOpen, step.targetId, jarvisOpen])

  useEffect(() => {
    if (!active) return
    let frame = 0
    const update = () => {
      if (!targetTrackingReady.current || frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        if (targetRef.current) measureTarget(targetRef.current)
      })
    }
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    targetObserverRef.current = observer
    if (targetRef.current) observer.observe(targetRef.current)
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', update); window.removeEventListener('scroll', update); observer.disconnect(); targetObserverRef.current = null }
  }, [active, step.targetId])

  useEffect(() => {
    if (!active || paused || !step.scanPage || currentPage !== step.page) return
    let timer = 0
    let stopped = false
    let downward = true
    let frame = 0
    const stop = () => {
      stopped = true
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      window.scrollTo({ top: window.scrollY, behavior: 'instant' })
    }
    const move = () => {
      if (stopped) return
      const section = document.querySelector<HTMLElement>(step.page === 'home' ? '.story-root' : `[data-tour-id="${step.targetId}"]`)
      if (!section) return
      const bounds = section.getBoundingClientRect()
      const top = Math.max(0, window.scrollY + bounds.top - 80)
      const bottom = Math.max(top, Math.min(document.documentElement.scrollHeight - window.innerHeight, window.scrollY + bounds.bottom - window.innerHeight))
      const from = window.scrollY
      const destination = downward ? bottom : top
      const pixelsPerSecond = step.targetId === 'product-entry' ? 100 : 800
      const duration = Math.max(800, Math.abs(destination - from) / pixelsPerSecond * 1000)
      const started = performance.now()
      let lastPaint = 0
      const tick = (now: number) => {
        if (stopped) return
        const progress = Math.min(1, (now - started) / duration)
        if (now - lastPaint >= 33 || progress === 1) {
          window.scrollTo({ top: from + (destination - from) * progress, behavior: 'instant' })
          lastPaint = now
        }
        if (progress < 1) frame = window.requestAnimationFrame(tick)
        else if (step.targetId !== 'product-entry') timer = window.setTimeout(move, 2000)
      }
      frame = window.requestAnimationFrame(tick)
      downward = !downward
    }
    timer = window.setTimeout(move, 1200)
    window.addEventListener('wooaeyoung:pause-tour-demos', stop)
    window.addEventListener('touchstart', stop, { passive: true, once: true })
    window.addEventListener('input', stop, { once: true })
    return () => {
      stop()
      window.removeEventListener('wooaeyoung:pause-tour-demos', stop)
      window.removeEventListener('touchstart', stop)
      window.removeEventListener('input', stop)
    }
  }, [active, paused, index, currentPage, step.page, step.scanPage, step.targetId])

  useEffect(() => {
    if (!active || paused || currentPage !== step.page) return
    if (step.targetId === 'nearby-vets') {
      const timer = window.setTimeout(() => {
        document.querySelector<HTMLButtonElement>('#nearby-vets .vet-head button:not(:disabled)')?.click()
      }, 800)
      return () => window.clearTimeout(timer)
    }
    const events: Record<string, string> = {
      'records-page': 'wooaeyoung:demo-records',
      'records-workspace': 'wooaeyoung:demo-record-report',
      'support-search': 'wooaeyoung:demo-support-search',
      'jarvis-toggle': 'wooaeyoung:demo-jarvis',
      'roaming-pet': 'wooaeyoung:demo-pet',
    }
    const event = events[step.targetId]
    if (!event) return
    const timer = window.setTimeout(() => window.dispatchEvent(new Event(event)), 700)
    return () => {
      window.clearTimeout(timer)
      window.dispatchEvent(new Event('wooaeyoung:pause-tour-demos'))
    }
  }, [active, paused, index, currentPage, step.page, step.targetId])
  useEffect(() => {
    if (!active || step.targetId !== 'analysis-run') autoAnalysisStarted.current = false
  }, [active, step.targetId])

  useEffect(() => {
    if (!active || !autoAdvance) return
    if (index === STEPS.length - 1 && voiceEnabled && (!arrived || voiceLoading || speaking)) return
    if (step.targetId === 'pet-profile' || step.targetId === 'product-entry') {
      window.dispatchEvent(new CustomEvent('wooaeyoung:tour-fill-analysis', {
        detail: step.targetId === 'pet-profile' ? 'profile' : 'product',
      }))
    }
    if (step.targetId === 'analysis-run') {
      let cancelled = false
      let stageTimeElapsed = false
      const check = () => {
        if (cancelled || currentPage !== 'analysis') return
        const page = document.querySelector<HTMLElement>('[data-tour-id="analysis-page"]')
        const button = page?.querySelector<HTMLButtonElement>('[data-tour-id="analysis-run"]')
        if (!page || !button) return
        const state = page.dataset.tourState
        if (autoAnalysisStarted.current && state === 'complete' && stageTimeElapsed) {
          cancelled = true
          setIndex(current => Math.min(current + 1, STEPS.length - 1))
        } else if (autoAnalysisStarted.current && state === 'error') {
          setAutoAdvance(false)
        } else if (!autoAnalysisStarted.current && !button.disabled && state !== 'loading') {
          autoAnalysisStarted.current = true
          button.click()
        }
      }
      const observer = new MutationObserver(check)
      const page = document.querySelector('[data-tour-id="analysis-page"]')
      if (page) observer.observe(page, { attributes: true, subtree: true, attributeFilter: ['data-tour-state', 'disabled'] })
      const timer = window.setTimeout(check, 800)
      const stageTimer = window.setTimeout(() => {
        stageTimeElapsed = true
        check()
      }, AUTO_STAGE_SECONDS[index] * 1000)
      return () => { cancelled = true; observer.disconnect(); window.clearTimeout(timer); window.clearTimeout(stageTimer) }
    }
    const timer = window.setTimeout(() => {
      if (index === STEPS.length - 1) {
        close()
        return
      }
      if (index === 0) startLanguageDemo()
      else clearLanguageDemo()
      setPausedStep(null)
      setIndex(current => Math.min(current + 1, STEPS.length - 1))
    }, AUTO_STAGE_SECONDS[index] * 1000)
    return () => window.clearTimeout(timer)
  }, [active, autoAdvance, index, close, startLanguageDemo, clearLanguageDemo, currentPage, step.targetId, index === STEPS.length - 1 && voiceEnabled && (!arrived || voiceLoading || speaking)])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('wooaeyoung:tour-result-overview', { detail: active && index === 8 }))
    return () => { window.dispatchEvent(new CustomEvent('wooaeyoung:tour-result-overview', { detail: false })) }
  }, [active, index, currentPage])

  useEffect(() => {
    if (!active || index !== 8 || paused) return
    let frame = 0
    let timer = 0
    let stopped = false
    const panel = document.querySelector<HTMLElement>('.analysis-page #step-3')
    if (!panel) return
    const expanded = Array.from(panel.querySelectorAll<HTMLDetailsElement>('details')).filter(item => !item.open)
    expanded.forEach(item => { item.open = true })
    panel.scrollTop = 0
    const stop = () => { stopped = true; window.clearTimeout(timer); window.cancelAnimationFrame(frame) }
    timer = window.setTimeout(() => {
      const started = performance.now()
      const distance = Math.max(0, panel.scrollHeight - panel.clientHeight)
      const tick = (now: number) => {
        if (stopped) return
        const progress = Math.min(1, (now - started) / 11000)
        panel.scrollTop = distance * progress
        if (progress < 1) frame = window.requestAnimationFrame(tick)
      }
      frame = window.requestAnimationFrame(tick)
    }, 1500)
    window.addEventListener('wooaeyoung:pause-tour-demos', stop)
    return () => { stop(); window.removeEventListener('wooaeyoung:pause-tour-demos', stop); panel.scrollTop = 0; expanded.forEach(item => { item.open = false }) }
  }, [active, index, paused])

  if (!active) return null
  const last = index === STEPS.length - 1
  const mascot = character === 'dog' ? <img src="/pets/dog-transparent.png" alt="" /> : '🐱'
  const tourGroup = [0, 2, 4, 5, 6, 7, 9, 11].includes(index)
    ? language === 'en' ? 'CORE' : language === 'ja' ? '基本' : '핵심 기능'
    : language === 'en' ? 'DETAILS' : language === 'ja' ? '詳細' : '세부 기능'

  return createPortal(<div className="feature-tour" role="region" aria-label={copy?.label ?? '기능 둘러보기'} aria-live="polite" data-tour-step={index + 1} data-tour-target={step.targetId}>
    <div className="feature-tour-shade" aria-hidden="true" />
    {rect && <div className="feature-tour-spotlight" style={rect} aria-hidden="true" />}
    <div ref={guideRef} className={`feature-tour-guide is-${position?.side ?? 'right'}`} style={{ left: position?.left ?? 16, top: position?.top ?? 16 }}>
      <span className={`feature-tour-character ${speaking ? 'is-speaking' : ''}`} data-tour-id={step.targetId === 'roaming-pet' ? step.targetId : 'tour-character'} role="img" aria-label={character === 'dog' ? narratorCopy.dog : narratorCopy.cat}>{mascot}</span>
      <section ref={cardRef} className="feature-tour-card">
      <div className="feature-tour-card-head">
        <span className="feature-tour-step-label"><b>{tourGroup}</b> · {String(index + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}<br />{step.eyebrow}</span>
        <div className="feature-tour-quick-actions">
          <button type="button" onClick={() => setSettingsOpen(open => !open)} aria-label={copy.settings} aria-expanded={settingsOpen}><Settings2 size={16} /></button>
          <button type="button" onClick={close} aria-label={copy.close}><X size={17} /></button>
        </div>
      </div>
      <div className="feature-tour-progress" aria-label={copy.progress(index + 1, STEPS.length)}><i style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} /></div>
      <h2>{step.title}</h2>
      <p>{detailsOpen ? liveAnalysisDescription : liveAnalysisDescription.split(/(?<=[。.!?요])\s+/)[0]}</p><button type="button" className="tour-details" onClick={() => setDetailsOpen(value => !value)}>{language === 'en' ? 'Details' : language === 'ja' ? '詳しく見る' : '자세히 보기'}</button>
      {settingsOpen && <div className="feature-tour-narrator">
        <div className="feature-tour-narrator-info">
          <strong>{character === 'dog' ? narratorCopy.dog : narratorCopy.cat}</strong>
          <small>{voiceLoading ? (language === 'ko' ? '음성 모델을 준비하고 있어요…' : language === 'ja' ? '音声モデルを準備しています…' : 'Preparing voice model…') : voiceError ? (language === 'ko' ? '음성을 불러오지 못했어요. 다시 시도해 주세요.' : language === 'ja' ? '音声を読み込めませんでした。もう一度お試しください。' : 'Voice could not load. Please retry.') : index === 0 ? narratorCopy.chorus : narratorCopy.voice(((index - 1) % 10) + 1)}</small>
          <div className={`feature-tour-chorus ${index === 0 ? 'is-chorus' : ''}`} aria-label={narratorCopy.chorus}>
            {Array.from({ length: 13 }, (_, voiceIndex) => <i key={voiceIndex} className={index === 0 || voiceIndex === ((index - 1) % 13) ? 'is-active' : ''} />)}
          </div>
        </div>
        <div className="feature-tour-narrator-controls" aria-label={narratorCopy.choose}>
          <button type="button" className={character === 'dog' ? 'is-selected' : ''} aria-label={narratorCopy.dog} aria-pressed={character === 'dog'} onClick={() => { setCharacter('dog'); localStorage.setItem(CHARACTER_KEY, 'dog') }}>🐶</button>
          <button type="button" className={character === 'cat' ? 'is-selected' : ''} aria-label={narratorCopy.cat} aria-pressed={character === 'cat'} onClick={() => { setCharacter('cat'); localStorage.setItem(CHARACTER_KEY, 'cat') }}>🐱</button>
          <button type="button" aria-label={voiceEnabled ? narratorCopy.turnOff : narratorCopy.turnOn} aria-pressed={voiceEnabled} onClick={() => setVoiceEnabled(enabled => { const next = !enabled; localStorage.setItem(VOICE_ENABLED_KEY, next ? 'on' : 'off'); return next })}>{voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>
        </div>
      </div>
      }
      <div className="feature-tour-actions">
        <button type="button" className="tour-auto" aria-pressed={autoAdvance} onClick={() => { setPausedStep(null); setAutoAdvance(value => !value) }}>{language === 'en' ? (autoAdvance ? 'Pause auto' : 'Auto play') : language === 'ja' ? (autoAdvance ? '自動停止' : '自動進行') : autoAdvance ? '자동 정지' : '자동 진행'}</button>
        <div>
          <button type="button" onClick={() => { if (index === 2) startLanguageDemo(); setPausedStep(null); setIndex(current => Math.max(0, current - 1)) }} disabled={index === 0} aria-label={copy.previousAria}><ChevronLeft size={17} /> {copy.previous}</button>
          <button type="button" className="feature-tour-next" onClick={() => { if (last) close(); else { if (index === 0) startLanguageDemo(); else clearLanguageDemo(); setPausedStep(null); setIndex(current => Math.min(current + 1, STEPS.length - 1)) } }}>{last ? copy.finish : <>{copy.next} <ChevronRight size={17} /></>}</button>
        </div>
      </div>
      </section>
    </div>
  </div>, document.body)
}
