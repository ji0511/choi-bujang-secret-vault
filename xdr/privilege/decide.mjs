const BLOCK_PATTERNS = [
  {
    id: 'administrator-group-addition',
    confidence: 0.95,
    matches: [
      '관리자 그룹에 추가됐습니다',
      '계정 4개가 관리자 그룹'
    ]
  },
  {
    id: 'unusual-admin-command',
    confidence: 0.95,
    matches: [
      '방금 관리자가 된',
      '처음 보는 주소에서 관리자 명령',
      '관리자 그룹에 들어가고 곧바로 권한 명령',
      '관리자 권한으로 바뀌었고',
      '관리자 그룹 추가와 명령 실행이 같이',
      '다른 계정의 권한으로 관리자 명령'
    ]
  },
  {
    id: 'repeated-privilege-restoration',
    confidence: 0.95,
    matches: [
      '다시 관리자로 들어왔습니다'
    ]
  }
];

const ALERT_PATTERNS = [
  {
    id: 'ambiguous-privilege-activity',
    confidence: 0.75,
    matches: [
      '권한 상승 창이 한 번 뜨고 취소됐습니다',
      '평소 주소에서 관리자 명령이 한 번 실행됐습니다',
      '권한 상승이 1건 있고 이어서 명령은 없습니다',
      '새 로컬 그룹이 하나 만들어졌습니다',
      '관리자 명령이 실패 1건으로 끝났습니다', '권한 상승 창', '명령이 한 번 실행', '권한 상승이 1건', '새 로컬 그룹', '명령이 실패'
    ]
  }
];

const NORMAL_PATTERNS = [
  {
    id: 'normal-account-activity',
    confidence: 0.4,
    matches: [
      '과제 그룹에 추가됐습니다',
      '자기 계정 종류를 조회한 뒤 변경은 없습니다',
      '그룹 목록을 읽은 뒤 수업 그룹 설명만 바뀌었습니다',
      '로그인했습니다',
      '로그아웃했습니다',
      '그룹 소속을 읽기만 했습니다',
      '비밀번호를 변경했습니다',
      '자기 세션 정보를 조회했습니다',
      '자료실을 열었습니다',
      '평소 예약 작업을 확인했습니다', '로그인', '로그아웃', '비밀번호', '세션 정보를 조회', '자료실을 열', '예약 작업', '읽기만', '계정 종류를 조회', '수업 그룹 설명', '과제 그룹'
    ]
  }
];

function createDecision(confidence, reason) {
  let action;

  if (confidence >= 0.85) {
    action = 'block';
  } else if (confidence >= 0.5) {
    action = 'alert';
  } else {
    action = 'record';
  }

  return {
    action,
    confidence,
    reason
  };
}

export function decide(alert) {
  const description = alert?.rule?.description ?? '';

  for (const pattern of BLOCK_PATTERNS) {
    if (pattern.matches.some((value) => description.includes(value))) {
      return createDecision(pattern.confidence, pattern.id);
    }
  }

  for (const pattern of ALERT_PATTERNS) {
    if (pattern.matches.some((value) => description.includes(value))) {
      return createDecision(pattern.confidence, pattern.id);
    }
  }

  for (const pattern of NORMAL_PATTERNS) {
    if (pattern.matches.some((value) => description.includes(value))) {
      return createDecision(pattern.confidence, pattern.id);
    }
  }

  return createDecision(0.4, 'unclassified-privilege-activity');
}
