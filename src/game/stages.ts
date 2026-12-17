import { BossConfig } from './types';

export const BOSS_STAGES: BossConfig[] = [
  {
    id: 0,
    key: 'warden',
    name: '잿불의 수호자',
    subtitle: '타락한 화염 검의 기사',
    titleEn: 'Ashen Warden',
    description:
      '거울 성소의 외곽 회랑을 지키던 옛 성기사. 성소가 침묵하던 날 꺼지지 않는 잿불에 몸을 불살랐으며, 침입자를 가리는 눈먼 검날만이 여전히 타오르고 있다.',
    tip: '화염탄을 반사하면 보스에게 추가 폭발 피해를 입힙니다. 돌진과 화염 충격파는 Shift 대시로 회피하세요.',
    maxHp: 175,
    maxPosture: 62,
    accentColor: '#fb923c',
    themeColor: '#7c2d12',
  },
  {
    id: 1,
    key: 'witch',
    name: '서리의 마녀',
    subtitle: '빙결의 첨탑을 지배하는 술사',
    titleEn: 'Frost Witch',
    description:
      '얼어붙은 북쪽 첨탑에서 시간마저 빙결시킨 은둔 술사. 차가운 수정 거울 속에 옛 기억을 봉인한 채, 성소에 발을 들인 모든 온기를 앗아간다.',
    tip: '얼음 탄환을 반사하면 마녀의 이동 속도가 크게 느려집니다. 바닥의 얼음 장판 예고에서 빠르게 벗어나세요.',
    maxHp: 220,
    maxPosture: 74,
    accentColor: '#38bdf8',
    themeColor: '#0c4a6e',
  },
  {
    id: 2,
    key: 'watcher',
    name: '심연의 감시자',
    subtitle: '공허의 장막을 두른 거대 눈동자',
    titleEn: 'Abyssal Watcher',
    description:
      '부서진 거울의 뒷면에서 태어난 심연의 파수꾼. 빛조차 삼키는 자줏빛 장막을 두른 채, 되돌아온 의지가 왕좌에 닿지 못하도록 영원히 감시한다.',
    tip: '공허 탄환 반사는 주변 적탄을 끌어당깁니다. 보라색 흡수 장막이 켜진 동안에는 반격 대신 회피에 집중하세요.',
    maxHp: 265,
    maxPosture: 86,
    accentColor: '#c084fc',
    themeColor: '#3b0764',
  },
  {
    id: 3,
    key: 'king',
    name: '거울의 왕',
    subtitle: '마지막 반사를 심판하는 최종 지배자',
    titleEn: 'The Mirror King',
    description:
      '모든 속성과 반사의 이치를 쥔 성소의 군주. 거울에 비친 수많은 파멸을 왕관으로 엮어 썼으며, 마지막 반사를 통해 도전자 자신의 빛을 시험한다.',
    tip: '2페이즈 거울 태세 중 반사하면 왕이 탄환을 되받아칩니다. 3페이즈의 번개 탄환은 반사 시 자세 게이지를 크게 깎습니다.',
    maxHp: 340,
    maxPosture: 96,
    accentColor: '#67e8f9',
    themeColor: '#1e1b4b',
  },
];
