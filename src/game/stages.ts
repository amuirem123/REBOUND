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
    tip: '화염탄을 반사하면 보스에게 추가 폭발 피해를 입힙니다. 2페이즈 시작 시 소환되는 기둥 뒤로 숨어 거대 충격파를 방어하세요.',
    maxHp: 235,
    maxPosture: 68,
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
    tip: '얼음 탄환을 반사하면 마녀의 이동 속도가 크게 느려집니다. 2페이즈에는 3초 뒤 폭발하는 얼음 창이 떨어지니 폭발 범위 밖으로 피하세요.',
    maxHp: 205,
    maxPosture: 82,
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
    tip: '공허 균열과 수축 링 탄환을 반사하면 주변 적탄을 끌어당깁니다. 최후의 발악 시 중앙 블랙홀을 공격·반사해 과부하시키세요.',
    maxHp: 340,
    maxPosture: 135,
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
    tip: '2페이즈 분신 등장 시 진짜 왕에게 반사하면 분신이 깨집니다. 3페이즈에는 거울로 투영된 세 보스의 대표 기술을 모두 돌파하세요.',
    maxHp: 420,
    maxPosture: 126,
    accentColor: '#67e8f9',
    themeColor: '#1e1b4b',
  },
];
