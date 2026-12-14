import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: '200mb' }));
app.use(express.urlencoded({ extended: true, limit: '200mb' }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_CATEGORIES = [
  'Bánh Tét',
  'Bánh Chưng',
  'Bánh Quy',
  'Bánh Cốm',
  'Bánh Đậu Xanh',
  'Bánh Phô Mai',
  'Bánh Tart Trứng',
  'Bánh Su Kem',
];

const PAYMENT_INFO = {
  bankName: process.env.BANK_NAME || 'VietinBank',
  bankBranch: process.env.BANK_BRANCH || 'CN DONG TP HO CHI MINH - PGD THUAN AN',
  accountNumber: process.env.BANK_ACCOUNT_NUMBER || '104883176853',
  accountName: process.env.BANK_ACCOUNT_NAME || 'TRUONG PHAM PHUONG THUY',
  qrImagePath: process.env.QR_IMAGE_PATH || '/backend/maqr.jpg',
  standard: 'VietQR / Napas 247',
};

// Phục vụ các đường dẫn dạng 'backend/banh-tet/...' hoặc '/backend/maqr.jpg' từ thư mục hiện tại
app.use('/backend', express.static(__dirname));

// Tạo thư mục uploads và phục vụ ảnh tải lên qua /uploads/...
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

function saveBase64ImageIfNeeded(image) {
  if (!image || typeof image !== 'string') return image;
  const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return image;

  const mime = match[1].toLowerCase();
  const base64Data = match[2];
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const ext = extMap[mime] || 'jpg';
  const fileName = `banh-${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  const filePath = path.join(uploadsDir, fileName);

  fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
  return `/uploads/${fileName}`;
}

const SEED_PRODUCTS = [
  // ================= 1. BÁNH TÉT =================
  {
    name: 'Bánh Tét Ngũ Sắc Nhân Đậu Xanh Trứng Muối Thịt Ba Chỉ',
    price: 165000,
    image: 'backend/banh-tet/tet-ngu-sac.jpg',
    category: 'Bánh Tét',
    description:
      'Bánh tét ngũ sắc gói lá chuối xanh, lớp nếp dẻo thơm phối màu đẹp mắt ôm trọn nhân đậu xanh bùi béo, trứng muối mặn ngọt hài hòa và thịt ba chỉ mềm thơm.',
  },
  {
    name: 'Bánh Tét Nhân Thịt Đậu Xanh',
    price: 120000,
    image: 'backend/banh-tet/banh-tet-thit-dau-xanh.jpg',
    category: 'Bánh Tét',
    description: 'Bánh tét dẻo thơm từ gạo nếp ngon, gói lá chuối xanh, nhân đậu xanh bùi béo và thịt ba chỉ ướp đậm đà.',
  },
  {
    name: 'Bánh Tét Nhân Chuối Đậu Đen',
    price: 95000,
    image: 'backend/banh-tet/Tet-chhuoi.jpg',
    category: 'Bánh Tét',
    description: 'Bánh tét ngọt thanh truyền thống với chuối xiêm chín dẻo, đậu đen ninh bùi và nếp dẻo thơm.',
  },
  {
    name: 'Bánh Tét Lá Cẩm Nhân Thập Cẩm',
    price: 145000,
    image: 'backend/banh-tet/mon-an-kem-banh-tet-la-cam.jpg',
    category: 'Bánh Tét',
    description: 'Nếp nhuộm màu tím đẹp mắt từ lá cẩm tự nhiên kết hợp đậu xanh, thịt mỡ và trứng muối bùi ngậy.',
  },

  // ================= 2. BÁNH CHƯNG =================
  {
    name: 'Bánh Chưng Truyền Thống Đậu Xanh Thịt Lợn',
    price: 110000,
    image: 'backend/banh-chung/banh-chung-thit.jpg',
    category: 'Bánh Chưng',
    description: 'Bánh chưng vuông vức gói lá dong tươi, hạt nếp dẻo rền quyện cùng đậu xanh mịn và thịt lợn tiêu thơm.',
  },
  {
    name: 'Bánh Chưng Gấc Đỏ Tài Lộc',
    price: 135000,
    image: 'backend/banh-chung/chung-gac.jpg',
    category: 'Bánh Chưng',
    description: 'Gạo nếp trộn gấc tươi đỏ cam tự nhiên, hương thơm dịu nhẹ, nhân đậu xanh và thịt ba chỉ mềm béo.',
  },
  {
    name: 'Bánh Chưng Chay Nấm Hương Hạt Sen',
    price: 105000,
    image: 'backend/banh-chung/banh-chung-hat-sen.jpg',
    category: 'Bánh Chưng',
    description: 'Phiên bản bánh chưng thanh đạm với đậu xanh, hạt sen bùi ngọt, nấm hương và chả chay thơm ngon.',
  },
  {
    name: 'Bánh Chưng Ngũ Sắc Đặc Sản',
    price: 160000,
    image: 'backend/banh-chung/Ngu-Sac-Banh-Chung.jpg',
    category: 'Bánh Chưng',
    description:
      'Bánh chưng ngũ sắc bắt mắt với gạo nếp dẻo thơm nhuộm màu tự nhiên (đỏ, vàng, xanh, tím, trắng), hạt nếp săn dẻo, hương thơm quyến rũ và phần nhân đậm đà bùi béo, thích hợp bày mâm lễ hoặc làm quà biếu.',
  },

  // ================= 3. BÁNH QUY =================
  {
    name: 'Bánh Quy Bơ Pháp Giòn Rụm',
    price: 55000,
    image: 'backend/banh-quy/quy-gion.jpg',
    category: 'Bánh Quy',
    description: 'Bánh quy nướng vàng đều, vị ngọt dịu thanh và hương bơ thơm nhẹ, giòn tan khi thưởng thức.',
  },
  {
    name: 'Bánh Quy Socola Chip',
    price: 65000,
    image: 'backend/banh-quy/quy-socola.jpg',
    category: 'Bánh Quy',
    description: 'Cốt quy giòn xốp hòa quyện những mảnh socola chip đậm vị ngọt đắng cân bằng hấp dẫn.',
  },
  {
    name: 'Bánh Quy Hạnh Nhân Hạt Điều',
    price: 75000,
    image: 'backend/banh-quy/quy-hanh-nhan.jpg',
    category: 'Bánh Quy',
    description: 'Bánh quy ít ngọt giàu dinh dưỡng với lát hạnh nhân giòn thơm và hạt điều rang bùi béo.',
  },
  {
    name: 'Bánh Quy Xoắn Ốc Quế Thơm Bơ',
    price: 62000,
    image: 'backend/banh-quy/quy-cuon-que.jpg',
    category: 'Bánh Quy',
    description:
      'Bánh quy lát tròn cuộn xoắn ốc đẹp mắt, lớp bột bơ vàng giòn hòa quyện vân quế/ca cao thơm nồng, vị ngọt dịu nhẹ dễ ăn kèm trà hoặc cà phê.',
  },
  {
    name: 'Bánh Quy Ống Cuộn Mè Đen Giòn Rụm',
    price: 58000,
    image: 'backend/banh-quy/quy-cuon.jpg',
    category: 'Bánh Quy',
    description:
      'Bánh quy nướng cuộn ống mảnh giòn tan, rắc đều hạt mè đen rang bùi béo, mang lại cảm giác giòn rụm và hương thơm truyền thống hấp dẫn.',
  },
  {
    name: 'Bánh Quy Nhân Mứt Hoa Quả (Hoa & Trái Tim)',
    price: 68000,
    image: 'backend/banh-quy/quy-muc.jpg',
    category: 'Bánh Quy',
    description:
      'Bánh quy bơ tạo hình bông hoa và trái tim bắt mắt, phần nhân mứt trái cây chua ngọt dịu nhẹ ở giữa giúp bánh thơm ngon, không ngấy.',
  },

  // ================= 4. BÁNH CỐM =================
  {
    name: 'Bánh Cốm Nhân Đậu Xanh ',
    price: 60000,
    image: 'backend/banh-com/com-dau-xanh.jpg',
    category: 'Bánh Cốm',
    description: 'Vỏ cốm xanh dẻo mềm thơm mùi lúa non, nhân đậu xanh sên nhuyễn quyện dừa sợi ngọt thanh.',
  },
  {
    name: 'Bánh Cốm Nhân Mứt Sen',
    price: 68000,
    image: 'backend/banh-com/mut_hat_sen_tran.jpg',
    category: 'Bánh Cốm',
    description: 'Sự kết hợp tinh tế giữa lớp cốm dẻo mịn và nhân mứt sen bùi ngọt, mang đậm hương vị truyền thống.',
  },
  {
    name: 'Bánh Cốm Sầu Riêng Dẻo Thơm',
    price: 78000,
    image: 'backend/banh-com/Banh-com-sau-rieng.jpg',
    category: 'Bánh Cốm',
    description: 'Lớp cốm xanh dẻo dai ôm trọn phần nhân đậu xanh và sầu riêng thơm béo đặc trưng.',
  },

  // ================= 5. BÁNH ĐẬU XANH =================
  {
    name: 'Bánh Đậu Xanh Truyền Thống',
    price: 50000,
    image: 'backend/banh-dau-xanh/banh-dau-xanh-1.jpg',
    category: 'Bánh Đậu Xanh',
    description: 'Bánh đậu xanh mịn tơi, tan nhẹ trên đầu lưỡi với vị bùi béo từ đậu xanh rang và tinh dầu hoa bưởi.',
  },
  {
    name: 'Bánh Đậu Xanh Nhân Sầu Riêng',
    price: 62000,
    image: 'backend/banh-dau-xanh/dau-xanh-sau-rieng.jpg',
    category: 'Bánh Đậu Xanh',
    description: 'Bánh đậu xanh mềm mịn kết hợp nhân sầu riêng thơm ngậy, ngọt vừa phải, hợp dùng kèm trà nóng.',
  },
  {
    name: 'Bánh Đậu Xanh Trà Xanh Matcha',
    price: 58000,
    image: 'backend/banh-dau-xanh/banh-dau-xanh-tra-xanh.jpg',
    category: 'Bánh Đậu Xanh',
    description: 'Đậu xanh mịn bùi hòa quyện hương trà xanh thanh mát, hậu vị dịu nhẹ không gây ngấy.',
  },

  // ================= 6. BÁNH PHÔ MAI =================
  {
    name: 'Bánh Phô Mai Nướng Cổ Điển',
    price: 85000,
    image: 'backend/banh-pho-mai/pho-mai-1.jpg',
    category: 'Bánh Phô Mai',
    description: 'Cốt phô mai mềm ẩm béo mịn trên đế bánh quy giòn nhẹ, vị ngọt dịu hài hòa.',
  },
  {
    name: 'Bánh Phô Mai Chanh Dây Tươi',
    price: 90000,
    image: 'backend/banh-pho-mai/pho-mai-chanh-dây.jpg',
    category: 'Bánh Phô Mai',
    description: 'Kem phô mai mát lạnh béo ngậy phủ sốt chanh dây chua thanh giúp cân bằng vị cực kỳ dễ ăn.',
  },
  {
    name: 'Bánh Phô Mai Dâu Tây',
    price: 95000,
    image: 'backend/banh-pho-mai/pho-mai-dau.jpg',
    category: 'Bánh Phô Mai',
    description: 'Lớp kem phô mai mịn mượt kết hợp dâu tây tươi ngọt dịu, đẹp mắt và thơm mát.',
  },
  {
    name: 'Bánh Kéo Sợi Phô Mai',
    price: 75000,
    image: 'backend/banh-pho-mai/pho-mai-keo-so.jpg',
    category: 'Bánh Phô Mai',
    description:
      'Bánh nướng vàng rắc mè thơm bùi với lớp vỏ giòn nhẹ, ruột mềm xốp và nhân phô mai nóng chảy béo ngậy kéo sợi dài hấp dẫn.',
  },
  {
    name: 'Phô Mai Que Chiên Giòn',
    price: 55000,
    image: 'backend/banh-pho-mai/pho-mai-que.jpg',
    category: 'Bánh Phô Mai',
    description:
      'Phô mai que bọc lớp bột chiên xù vàng ươm giòn rụm bên ngoài, bên trong phô mai béo dẻo nóng hổi kéo sợi bắt mắt.',
  },
];

function isValidGmail(gmail = '') {
  const normalized = String(gmail).trim().toLowerCase();
  return /^[a-z0-9._%+-]+@gmail\.com$/.test(normalized);
}

function isValidPassword(password = '') {
  const hasUpper = /[A-Z]/.test(String(password));
  const hasNumber = /\d/.test(String(password));
  return hasUpper && hasNumber;
}

function calculateRatingStats(reviews = []) {
  const reviewCount = reviews.length;
  if (reviewCount === 0) {
    return { averageRating: 0, reviewCount: 0 };
  }
  const totalStars = reviews.reduce((sum, rev) => sum + Number(rev.rating || 0), 0);
  const averageRating = Number((totalStars / reviewCount).toFixed(1));
  return { averageRating, reviewCount };
}

function formatProductWithRating(productDoc) {
  const obj = typeof productDoc.toObject === 'function' ? productDoc.toObject() : productDoc;
  const stats = calculateRatingStats(obj.reviews || []);
  return {
    ...obj,
    averageRating: stats.averageRating,
    reviewCount: stats.reviewCount,
  };
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('Đã kết nối thành công với MongoDB!');

    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      await Product.insertMany(SEED_PRODUCTS);
      console.log('Đã thêm sẵn danh sách bánh thuộc các loại bánh lên MongoDB!');
    }
  })
  .catch((err) => console.error('Lỗi kết nối MongoDB:', err));

app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    dbConnected,
    message: dbConnected ? 'Server & MongoDB đang hoạt động' : 'Server chạy nhưng chưa nối MongoDB',
  });
});

app.get('/api/payment/qr', (req, res) => {
  const { amount, orderCode, username } = req.query;
  const cleanCode = String(orderCode || '').trim();
  const cleanUser = String(username || '').trim();
  const transferContent = cleanCode
    ? `TT DON ${cleanCode}`
    : cleanUser
      ? `TT BANH ${cleanUser}`
      : 'THANH TOAN DON HANG';

  const fullQrUrl = `${req.protocol}://${req.get('host')}${PAYMENT_INFO.qrImagePath}`;

  res.json({
    ...PAYMENT_INFO,
    qrImageUrl: fullQrUrl,
    amount: amount ? Number(amount) : undefined,
    transferContent,
  });
});

// Lấy danh sách loại bánh (kết hợp mặc định + các loại bánh đã có trong MongoDB)
app.get('/api/categories', async (req, res) => {
  try {
    const dbCategories = await Product.distinct('category');
    const merged = [...DEFAULT_CATEGORIES];
    for (const cat of dbCategories) {
      const cleaned = String(cat || '').trim();
      if (cleaned && !merged.includes(cleaned)) {
        merged.push(cleaned);
      }
    }
    res.json(['Tất cả', ...merged]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const rawGmail = req.body.gmail ?? req.body.email ?? req.body.username ?? '';
    const gmail = String(rawGmail).trim().toLowerCase();
    const { password, fullName } = req.body;

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập họ và tên!' });
    }

    if (!isValidGmail(gmail)) {
      return res.status(400).json({
        message: 'Gmail bắt buộc phải đúng định dạng và có đuôi @gmail.com!',
      });
    }

    if (!isValidPassword(password || '')) {
      return res.status(400).json({
        message: 'Mật khẩu phải có ít nhất 1 chữ hoa (A-Z) và 1 chữ số (0-9)!',
      });
    }

    const existing = await User.findOne({
      $or: [{ email: gmail }, { username: gmail }],
    });
    if (existing) {
      return res.status(400).json({ message: 'Địa chỉ Gmail này đã được đăng ký!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: gmail,
      email: gmail,
      password: hashedPassword,
      fullName: String(fullName).trim(),
      role: 'user',
    });

    res.status(201).json({
      _id: user._id,
      username: user.username,
      email: user.email || user.username,
      fullName: user.fullName,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const rawGmail = req.body.gmail ?? req.body.email ?? req.body.username ?? '';
    const gmail = String(rawGmail).trim().toLowerCase();
    const { password } = req.body;

    if (!isValidGmail(gmail)) {
      return res.status(400).json({
        message: 'Vui lòng nhập Gmail hợp lệ có đuôi @gmail.com!',
      });
    }

    if (!isValidPassword(password || '')) {
      return res.status(400).json({
        message: 'Mật khẩu phải có ít nhất 1 chữ hoa (A-Z) và 1 chữ số (0-9)!',
      });
    }

    const user = await User.findOne({
      $or: [{ email: gmail }, { username: gmail }],
    });
    if (!user) {
      return res.status(400).json({ message: 'Sai Gmail hoặc mật khẩu!' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Sai Gmail hoặc mật khẩu!' });
    }

    res.json({
      _id: user._id,
      username: user.username,
      email: user.email || user.username,
      fullName: user.fullName,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const { search, category } = req.query;
    const filter = {};

    if (category && category !== 'Tất cả') {
      filter.category = category;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products.map(formatProductWithRating));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const { name, price, image, category, description } = req.body;
    const savedImage = saveBase64ImageIfNeeded(image);
    const newProduct = await Product.create({
      name,
      price,
      image: savedImage,
      category: String(category || '').trim(),
      description,
    });
    res.status(201).json(formatProductWithRating(newProduct));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { name, price, image, category, description } = req.body;
    const savedImage = saveBase64ImageIfNeeded(image);
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      {
        name,
        price,
        image: savedImage,
        category: String(category || '').trim(),
        description,
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Không tìm thấy bánh' });
    res.json(formatProductWithRating(updated));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: 'Đã xóa bánh thành công!' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const { userId, username, rating, comment } = req.body;
    if (!userId) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập để viết đánh giá!' });
    }

    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Số sao đánh giá phải từ 1 đến 5!' });
    }

    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập nội dung bình luận!' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Không tìm thấy bánh' });

    product.reviews.push({
      userId,
      username,
      rating: numericRating,
      comment: String(comment).trim(),
    });
    await product.save();
    res.status(201).json(formatProductWithRating(product));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/products/:productId/reviews/:reviewId', async (req, res) => {
  try {
    const { userId, rating, comment } = req.body;
    if (!userId) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập để sửa bình luận!' });
    }

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: 'Không tìm thấy bánh' });

    const review = product.reviews.id(req.params.reviewId);
    if (!review) return res.status(404).json({ message: 'Không tìm thấy bình luận' });

    if (!review.userId || review.userId.toString() !== String(userId)) {
      return res.status(403).json({
        message: 'Chỉ tài khoản đã viết bình luận này mới được sửa bình luận của chính mình!',
      });
    }

    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Số sao đánh giá phải từ 1 đến 5!' });
    }

    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ message: 'Nội dung bình luận không được để trống!' });
    }

    review.rating = numericRating;
    review.comment = String(comment).trim();
    await product.save();
    res.json(formatProductWithRating(product));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/products/:productId/reviews/:reviewId', async (req, res) => {
  try {
    const userId = req.body?.userId || req.query?.userId;
    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: 'Không tìm thấy bánh' });

    const review = product.reviews.id(req.params.reviewId);
    if (!review) return res.status(404).json({ message: 'Không tìm thấy bình luận' });

    if (!userId || !review.userId || review.userId.toString() !== String(userId)) {
      return res.status(403).json({
        message: 'Chỉ tài khoản đã viết bình luận này mới được xóa bình luận của chính mình!',
      });
    }

    review.deleteOne();
    await product.save();
    res.json(formatProductWithRating(product));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const { userId } = req.query;
    const filter = userId ? { userId } : {};
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const {
      userId,
      username,
      items,
      totalAmount,
      originalAmount,
      discountAmount,
      paymentMethod,
      paymentStatus,
      bankTransferInfo,
    } = req.body;

    const resolvedBankInfo =
      bankTransferInfo ??
      (paymentMethod === 'bank_transfer' || paymentMethod === 'qr'
        ? PAYMENT_INFO
        : undefined);

    const newOrder = await Order.create({
      userId,
      username,
      items,
      totalAmount,
      originalAmount,
      discountAmount,
      paymentMethod,
      paymentStatus,
      bankTransferInfo: resolvedBankInfo,
    });
    res.status(201).json(newOrder);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Middleware xử lý lỗi chung (đặc biệt lỗi payload lớn 413 trả JSON dễ đọc)
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      message: 'Ảnh gửi lên vượt quá giới hạn cho phép (200MB). Vui lòng chọn ảnh nhỏ hơn.',
    });
  }
  if (err) {
    return res.status(err.status || 500).json({
      message: err.message || 'Lỗi máy chủ nội bộ',
    });
  }
  next();
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server chạy tại cổng ${PORT}`);
});