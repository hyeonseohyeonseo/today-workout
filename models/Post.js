const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PostSchema = new Schema({
  title: { type: String, required: true }, // 운동 종목 (예: [하체] 스쿼트)
  body: { type: String, required: true },  // 상세 내용 (예: 100kg 5세트 완료)
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Post', PostSchema);