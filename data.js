/* =========================================================
   과하개쌤 페이지 내용
   - 웹앱을 더하려면 APPS에 한 덩어리를 복사해 붙이고 고칩니다.
   - 연수를 더하려면 TRAININGS에 한 덩어리를 붙이고,
     files/학교폴더/ 에 zip 4개를 넣습니다.
   - 연수 자료는 암호로 잠가 둡니다. 아래 TRAININGS의 locked 값은
     원래 내용을 암호화한 것이라 여기서 직접 고칠 수 없습니다.
     연수 내용을 고치거나 더할 때는 클로드에게 원본과 암호를 주고 다시 잠가 달라고 합니다.
   - 연수 자료는 암호로 잠가 둡니다. 아래 TRAININGS의 locked 값은
     원래 내용을 암호화한 것이라 여기서 직접 고칠 수 없습니다.
     연수 내용을 고치거나 더할 때는 클로드에게 원본과 암호를 주고 다시 잠가 달라고 합니다.
   - 연수 참여자에게는 전용 주소를 알려 줍니다: 사이트주소/?s=학교id
     (예: https://hxeinstein.github.io/?s=gukwon)
   ========================================================= */

var PROFILE = {
  "name": "과하개쌤",
  "line": "수업과 학교 일이 조금 가벼워지는 웹앱을 만드는 과학 선생님",
  "instagram": "too.much.science"
};

var APPS = [
  {
    "id": "setuk",
    "name": "세특 도우미",
    "tag": "생활기록부",
    "who": "교과 선생님",
    "when": "학기말, 과목 세특 쓸 때",
    "summary": "성취기준과 수행 기록으로 과목 세특 초안을 한꺼번에 만들고, 기재요령으로 점검한 뒤 나이스 양식에 바로 채워요.",
    "thumb": "assets/apps/setuk/thumb.jpg",
    "url": "https://hxeinstein.github.io/setuk/",
    "flow": [
      "학생 명단과 과목·활동을 넣고, 수행 기록 양식(엑셀)에 학생별 수행 내용과 수준을 적어요.",
      "앱 규칙으로 초안을 바로 만들거나, 요청문을 복사해 노트북LM·제미나이에서 AI로 쓰고 기재요령으로 점검해요.",
      "AI 답을 통째로 붙여 넣으면 학생별로 나뉘어 들어가고, 글자 수 초과·금지어·빠진 학생을 알려 줘요.",
      "나이스에서 받은 세특 양식 파일을 고르면 세특 칸만 채워서 돌려줘요."
    ],
    "points": [
      "학생 이름과 학번은 앱 밖으로 나가지 않아요. AI에는 '학생01' 같은 번호로만 보내요.",
      "명단과 기록은 내 PC 브라우저에만 저장돼요. 서버에 올라가지 않아요.",
      "API 키가 없어도 복붙 방식으로 모든 기능을 쓸 수 있어요.",
      "AI 점검은 기재요령 쪽수와 원문을 함께 적게 하고, 그 원문이 기재요령에 실제로 있는지 앱이 확인해요."
    ],
    "get": "[바로 쓰기]를 누르면 새 탭에서 바로 열려요. [작업 파일 저장]으로 기록을 내 PC에 보관해 두세요."
  },
  {
    "id": "memory-board",
    "name": "우리 반 추억 칠판",
    "tag": "학급 운영",
    "who": "담임 선생님",
    "when": "학년말, 시험 끝난 뒤 1~2차시",
    "summary": "1년을 함께한 우리 반이 칠판 한 장에 모이는 학년말 마무리 활동",
    "thumb": "assets/apps/memory-board/thumb.jpg",
    "video": "assets/apps/memory-board/demo.mp4",
    "tall": true,
    "flow": [
      "선생님이 올린 우리 반 사진이 칠판 위로 차례차례 지나가요.",
      "칠판이 한 칸씩 확대되며, 학생이 직접 그린 그림과 짧은 편지가 분필 글씨로 나타나요.",
      "모두 끝나면 교실 불이 꺼지고, 선생님이 정한 마지막 인사가 떠요."
    ],
    "points": [
      "고른 노래 길이나 정한 시간에 맞춰 전체 흐름이 저절로 맞춰져요.",
      "분필로 그린 듯한 그림체와 손글씨 느낌의 글씨체",
      "배경음악은 파일이나 유튜브 링크로 넣을 수 있어요.",
      "한 명씩 나와 발표하지 않아도, 반 전체 이야기를 함께 봐요."
    ],
    "get": "사용을 원하시면 인스타그램 DM으로 연락 주세요. 주소와 사용 안내서를 보내 드려요."
  },
  {
    "id": "shh",
    "name": "쉿, 알이 자라요",
    "tag": "학급 운영",
    "who": "자습 감독 선생님",
    "when": "시험 기간 자습 시간 (40~60분)",
    "summary": "교실 TV에 띄우는 소음 측정기. 조용히 공부하면 알이 자라 자습이 끝날 때 부화해요.",
    "thumb": "assets/apps/shh/thumb.jpg",
    "video": "assets/apps/shh/demo.mp4",
    "flow": [
      "자습 시간, 소리 한계, 민감도를 고르고 [알 품기 시작]을 눌러요.",
      "조용하면 알이 따뜻하게 빛나며 자라고, 시끄러우면 알이 놀라서 조용 점수가 내려가요.",
      "자습이 끝나면 조용했던 만큼 아기 공룡·아기 펭귄·병아리 같은 동물이 태어나요."
    ],
    "points": [
      "설치·로그인·학생 기기 없이 주소 하나로 끝나요.",
      "시작할 때 교실 소리를 듣고 소리 한계를 자동으로 맞춰요.",
      "기침처럼 짧은 소리는 봐줘요.",
      "소리는 녹음하거나 저장하지 않아요."
    ],
    "get": "사용을 원하시면 인스타그램 DM으로 연락 주세요. 주소와 사용 안내서를 보내 드려요."
  },
  {
    "id": "santa",
    "name": "쉿, 비밀의 산타",
    "tag": "학급 운영",
    "who": "담임 선생님",
    "when": "12월, 크리스마스 전",
    "summary": "반 친구의 비밀 산타가 되어 이름을 숨긴 채 편지를 보내는 크리스마스 마니또 활동",
    "thumb": "assets/apps/santa/thumb.jpg",
    "soon": true,
    "flow": [
      "학생은 닉네임과 캐릭터를 골라 눈 내린 광장에 들어가요.",
      "몰래 챙겨 줄 친구에게 이름을 숨긴 채 산타 편지를 써요.",
      "받은 편지는 트리의 오너먼트에 걸리고, 눌러서 열어 봐요.",
      "크리스마스에 서로의 비밀 산타가 공개돼요."
    ],
    "points": [
      "반 모두가 편지를 쓰면 트리 꼭대기에 우리 반 별이 켜져요.",
      "편지를 다 쓴 친구는 광장에서 눈 놀이를 할 수 있어요.",
      "지금 다듬고 있어요. 완성되면 이 카드에서 알려 드릴게요."
    ],
    "get": "오픈 소식은 인스타그램에서 가장 먼저 알려 드려요."
  }
];

var TRAININGS = [
  {
    "id": "gukwon",
    "listed": false,
    "locked": {
      "salt": "yRL2db1fpUJbb8hSeTUx3g==",
      "iter": 310000,
      "iv": "p3/ySxsLLE76WRGN",
      "data": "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"
    }
  }
];
