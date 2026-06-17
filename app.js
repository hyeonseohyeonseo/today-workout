require('dotenv').config();
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const methodOverride = require('method-override');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const connectDB = require('./config/db');
const Post = require('./models/Post');
const User = require('./models/User');

const app = express();
// 포트 설정 (Render 배포 및 로컬 구동 공용)
const PORT = process.env.PORT || 3000;

// 데이터베이스 연결
connectDB();

// 미들웨어 설정
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(methodOverride('_method'));

// 뷰 엔진 설정 (EJS)
app.use(expressLayouts);
app.set('layout', './layouts/main');
app.set('view engine', 'ejs');

// 사용자 인증 미들웨어 (로그인 여부 확인)
const authMiddleware = (req, res, next) => {
  const token = req.cookies.token;
  if (!token) return res.redirect('/admin');
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    res.redirect('/admin');
  }
};

/** --- 사용자 화면 라우터 --- */
// 1. 메인 페이지 (전체 운동 기록 조회)
app.get('', async (req, res) => {
  try {
    const locals = { title: "오운완 기록장", description: "매일매일 운동 기록" };
    const data = await Post.find().sort({ createdAt: -1 }); // 최신순 정렬
    res.render('index', { locals, data });
  } catch (error) {
    res.status(500).send("서버 에러");
  }
});

// 2. 운동 기록 상세 보기
app.get('/post/:id', async (req, res) => {
  try {
    const data = await Post.findById({ _id: req.params.id });
    const locals = { title: data.title, description: "상세 기록" };
    res.render('post', { locals, data });
  } catch (error) {
    res.status(500).send("조회 에러");
  }
});

/** --- 관리자(나) 화면 및 기능 라우터 --- */
// 3. 관리자 로그인 페이지 이동
app.get('/admin', async (req, res) => {
  const locals = { title: "관리자 로그인", description: "오운완 관리자 페이지" };
  res.render('admin', { locals, layout: false }); // 로그인창은 깔끔하게 레이아웃 제외
});

// 4. 관리자 로그인 처리 (JWT 발급)
app.post('/admin', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(401).send('일치하는 계정이 없습니다.');

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return res.status(401).send('비밀번호가 틀렸습니다.');

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
    res.cookie('token', token, { httpOnly: true });
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send("로그인 오류");
  }
});

// 5. 관리자 대시보드 (★중복 코드를 지우고 정상적인 라우팅으로 단일화 완료)
app.get('/dashboard', authMiddleware, async (req, res) => {
  try {
    const data = await Post.find().sort({ createdAt: -1 });
    res.render('admin-dashboard', { 
      layout: './layouts/main', 
      data, 
      locals: { title: "대시보드", description: "운동 기록 관리" } 
    });
  } catch (error) {
    res.status(500).send("대시보드 로드 실패");
  }
});

// 6. 새 운동 기록 작성 페이지 이동
app.get('/add-post', authMiddleware, async (req, res) => {
  res.render('add-post', { layout: './layouts/main', locals: { title: "새 기록 작성" } });
});

// 7. 새 운동 기록 등록 (C)
app.post('/add-post', authMiddleware, async (req, res) => {
  try {
    const newPost = new Post({ title: req.body.title, body: req.body.body });
    await Post.create(newPost);
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send("등록 실패");
  }
});

// 8. 운동 기록 수정 페이지 이동 (★에러 처리 추가)
app.get('/edit-post/:id', authMiddleware, async (req, res) => {
  try {
    const data = await Post.findOne({ _id: req.params.id });
    res.render('edit-post', { layout: './layouts/main', data, locals: { title: "기록 수정" } });
  } catch (error) {
    res.status(500).send("수정 페이지 로드 실패");
  }
});

// 9. 운동 기록 수정하기 (U) (★에러 처리 추가)
app.put('/edit-post/:id', authMiddleware, async (req, res) => {
  try {
    await Post.findByIdAndUpdate(req.params.id, {
      title: req.body.title,
      body: req.body.body,
      updatedAt: Date.now()
    });
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send("수정 실패");
  }
});

// 10. 운동 기록 삭제하기 (D) (★에러 처리 추가)
app.delete('/delete-post/:id', authMiddleware, async (req, res) => {
  try {
    await Post.deleteOne({ _id: req.params.id });
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send("삭제 실패");
  }
});

// 11. 로그아웃
app.get('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/');
});

// 12. [최초 1회용] 관리자 계정 생성용 회원가입 주소 (계정 만들고 나면 주석 처리하세요!)
app.post('/register', async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({ username: req.body.username, password: hashedPassword });
    res.status(201).json({ message: "User Created", user });
  } catch (error) {
    res.status(500).send("회원가입 실패");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});