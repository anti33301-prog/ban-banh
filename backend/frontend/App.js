import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  ScrollView,
  StatusBar,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';  
                                                                           

import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

// THAY IPv4 MÁY TÍNH CỦA BẠN VÀO DÒNG DƯỚI ĐÂY
const API_URL = 'http://192.168.100.100:5000/api';
const SERVER_BASE_URL = API_URL.replace(/\/api$/, '');

// THÔNG TIN TÀI KHOẢN ADMIN MẶC ĐỊNH
const ADMIN_CONFIG = {
  fullName: 'huyno',
  email: 'noname123@gmail.com',
};

// CHÍNH SÁCH KHUYẾN MÃI
const DISCOUNT_RATE = 0.05; // Giảm 5% từ giá gốc cho tất cả bánh

// THÔNG TIN CHÂN TRANG TRƯỜNG & 2 THÀNH VIÊN (Sửa tên và ảnh tại đây)
const SCHOOL_FOOTER_CONFIG = {
  copyright: 'TRƯỜNG CAO ĐẲNG BÁCH KHOA SÀI GÒN © 2026',
  facebookUrl: 'https://www.facebook.com/BKCHCMBKCHCM',
  members: [
    {
      id: 'member-1',
      name: 'Trương Phạm Phương Thùy',
      image: require('./assets/Trương Phạm Phương Thùy.jpg'),
    },
    {
      id: 'member-2',
      name: 'Nguyễn Huy Hoàng',
      image: require('./assets/Nguyễn Huy Hoàng.jpg'),
    },
  ],
};

const FOOTER_MEMBERS_STORAGE_KEY = 'SCHOOL_FOOTER_MEMBERS';
const DELIVERY_ADDRESSES_STORAGE_KEY = 'SAVED_DELIVERY_ADDRESSES';

const DEFAULT_DELIVERY_ADDRESSES = [
  {
    id: 'addr-default-1',
    recipientName: 'Trương Phạm Phương Thùy',
    phone: '0356892347',
    area: 'Phường Bình Hòa, TP. Hồ Chí Minh',
    detailAddress: '21/1 Đồng An 2, Bình Hòa, Thuận An',
    fullAddress: '21/1 Đồng An 2, Bình Hòa, Thuận An, Phường Bình Hòa, TP. Hồ Chí Minh',
    isDefault: true,
  },
];

const QUICK_AREA_SUGGESTIONS = [
  'Phường Bình Hòa, TP. Hồ Chí Minh',
  'Phường Lái Thiêu, TP. Thuận An, TP. Hồ Chí Minh',
  'Phường An Phú, TP. Thuận An, TP. Hồ Chí Minh',
  'TP. Dĩ An, TP. Hồ Chí Minh',
  'TP. Thủ Đức, TP. Hồ Chí Minh',
];

const CURRENT_LOCATION_PRESET = {
  title: 'Đường số 2, Bình Hòa',
  subtitle: 'Phường Bình Hòa,Phường Bình Hòa,Hồ Chí Minh',
  area: 'Phường Bình Hòa, TP. Hồ Chí Minh',
  detailAddress: 'Đường số 2, Bình Hòa',
};

// THÔNG TIN TÀI KHOẢN NGÂN HÀNG TỪ ẢNH QR ĐÃ CUNG CẤP
const BANK_CONFIG = {
  bankId: 'ICB', // Mã BIN/viết tắt VietinBank (VietQR: ICB)
  bankDisplayName: 'VietinBank',
  branchName: 'VietinBank - CN DONG TP HO CHI MINH - PGD THUAN AN',
  accountNo: '104883176853',
  accountName: 'TRUONG PHAM PHUONG THUY',
  template: 'compact2',
};

// Đặt true để dùng ảnh maqr.jpg nằm trong thư mục frontend/assets/maqr.jpg
const USE_LOCAL_QR_IMAGE = true;
const LOCAL_QR_IMAGE_SOURCE = require('./assets/maqr.jpg');

const CATEGORIES = [
  'Tất cả',
  'Bánh Tét',
  'Bánh Chưng',
  'Bánh Quy',
  'Bánh Cốm',
  'Bánh Đậu Xanh',
  'Bánh Phô Mai',
  'Bánh Tart Trứng',
  'Bánh Su Kem',
  'Bánh kem sinh nhật',
  'Bánh kem socola',
  'Bánh macaron',
  'bánh entremet',
  'Bánh tiramisu',
  'bánh kem tiramisu matcha',
];

const PRODUCT_CATEGORY_OPTIONS = CATEGORIES.filter((cat) => cat !== 'Tất cả');

const PAYMENT_METHODS = [
  {
    id: 'cod',
    label: 'Nhận hàng (COD)',
    subtitle: 'Thanh toán khi nhận bánh',
    icon: 'cash-outline',
  },
  {
    id: 'transfer',
    label: 'Chuyển khoản',
    subtitle: 'Quét mã QR VietinBank',
    icon: 'qr-code-outline',
  },
];

let fallbackAccounts = [];
let fallbackCurrentUser = null;
let fallbackFooterMembers = SCHOOL_FOOTER_CONFIG.members.map((m) => ({ ...m }));
let fallbackAddresses = DEFAULT_DELIVERY_ADDRESSES.map((a) => ({ ...a }));

function removeVietnameseTones(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function isAdminAccount(user) {
  if (!user) return false;
  const userEmail = String(user.email || user.gmail || user.username || '')
    .trim()
    .toLowerCase();
  const userName = String(user.fullName || '').trim().toLowerCase();
  return (
    userEmail === ADMIN_CONFIG.email.toLowerCase() ||
    userName === ADMIN_CONFIG.fullName.toLowerCase()
  );
}

// Kiểm tra bánh thuộc diện Mua 1 Tặng 1 (Bánh Tart Trứng hoặc Bánh Su Kem)
function isBuyOneGetOneCake(product) {
  const combinedText = removeVietnameseTones(
    `${product?.name || ''} ${product?.category || ''}`
  );
  return (
    combinedText.includes('tart trung') || combinedText.includes('su kem')
  );
}

// Tính giá từ giá gốc sau khi giảm 5%
function getDiscountedUnitPrice(originalPrice) {
  const base = Math.max(0, Number(originalPrice || 0));
  return Math.round(base * (1 - DISCOUNT_RATE));
}

function isValidGmail(value = '') {
  const normalized = String(value).trim().toLowerCase();
  return /^[a-z0-9._%+-]+@gmail\.com$/.test(normalized);
}

function isValidPassword(password = '') {
  const hasUpper = /[A-Z]/.test(String(password));
  const hasNumber = /\d/.test(String(password));
  return hasUpper && hasNumber;
}

function isValidVnPhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  return /^0\d{8,10}$/.test(digits) || /^84\d{9,10}$/.test(digits);
}

function composeFullAddress(area = '', detailAddress = '') {
  const cleanDetail = String(detailAddress || '').trim();
  const cleanArea = String(area || '').trim();
  if (cleanDetail && cleanArea) {
    if (cleanDetail.toLowerCase().includes(cleanArea.toLowerCase())) {
      return cleanDetail;
    }
    return `${cleanDetail}, ${cleanArea}`;
  }
  return cleanDetail || cleanArea;
}

function resolveImageUri(image) {
  if (!image) {
    return 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500';
  }
  if (
    image.startsWith('http://') ||
    image.startsWith('https://') ||
    image.startsWith('file://') ||
    image.startsWith('content://') ||
    image.startsWith('data:image/')
  ) {
    return image;
  }
  return `${SERVER_BASE_URL}${image.startsWith('/') ? '' : '/'}${image}`;
}

function resolveMemberAvatarSource(image) {
  if (!image) return null;
  if (typeof image === 'string') {
    return { uri: resolveImageUri(image) };
  }
  return image;
}

function maskPhoneNumber(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 6) return phone || '';
  const prefix = digits.slice(0, 2);
  const suffix = digits.slice(-2);
  return `(+84)${prefix}${'*'.repeat(Math.max(3, digits.length - 4))}${suffix}`;
}

function buildVietQrImageUrl({ amount, addInfo }) {
  const safeAmount = Math.max(0, Number(amount || 0));
  const encodedInfo = encodeURIComponent(String(addInfo || '').trim());
  const encodedName = encodeURIComponent(String(BANK_CONFIG.accountName || '').trim());
  return `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-${BANK_CONFIG.template}.png?amount=${safeAmount}&addInfo=${encodedInfo}&accountName=${encodedName}`;
}

function getRatingStats(product) {
  const reviews = product?.reviews || [];
  if (reviews.length === 0) {
    return { avg: '0.0', count: 0 };
  }
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return {
    avg: (sum / reviews.length).toFixed(1),
    count: reviews.length,
  };
}

function canEditReview(currentUser, review) {
  if (!currentUser || !currentUser._id || !review || !review.userId) {
    return false;
  }
  return String(currentUser._id) === String(review.userId);
}

function formatPaymentMethodLabel(method) {
  if (method === 'transfer' || method === 'Chuyển khoản') {
    return 'Chuyển khoản';
  }
  return 'Nhận hàng (COD)';
}

async function apiRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== null) {
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${API_URL}${endpoint}`, options);
  const rawText = await response.text();

  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch (e) {
    throw new Error(
      `Máy chủ trả về không phải JSON (HTTP ${response.status}): ${rawText.slice(0, 120)}`
    );
  }

  if (!response.ok) {
    throw new Error(data.message || `Lỗi máy chủ (HTTP ${response.status})`);
  }
  return data;
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Quản lý nhiều tài khoản
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState('accounts'); // 'accounts' | 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [quickLoggingId, setQuickLoggingId] = useState(null);

  // Quản lý Thêm / Sửa bánh (chỉ Admin mới có quyền)
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodImageMime, setProdImageMime] = useState('image/jpeg');
  const [prodCategory, setProdCategory] = useState('Bánh Tét');
  const [prodDesc, setProdDesc] = useState('');

  // Quản lý Ảnh & Tên thành viên chân trang (mọi người thấy, chỉ Admin thêm/sửa)
  const [footerMembers, setFooterMembers] = useState(fallbackFooterMembers);
  const [memberModalVisible, setMemberModalVisible] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberNameInput, setMemberNameInput] = useState('');
  const [memberImageInput, setMemberImageInput] = useState(null);
  const [memberImageMime, setMemberImageMime] = useState('image/jpeg');

  // Quản lý Giỏ hàng, Địa chỉ giao hàng, Hình thức thanh toán, Mua & Lịch sử đơn hàng
  const [cart, setCart] = useState([]);
  const [cartVisible, setCartVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'transfer'
  const [deliveryAddresses, setDeliveryAddresses] = useState(fallbackAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState(
    DEFAULT_DELIVERY_ADDRESSES[0].id
  );
  const [addressPickerVisible, setAddressPickerVisible] = useState(false);

  // Form "Thêm địa chỉ mới"
  const [addAddressModalVisible, setAddAddressModalVisible] = useState(false);
  const [addrRecipientName, setAddrRecipientName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrAreaText, setAddrAreaText] = useState('');
  const [addrDetailText, setAddrDetailText] = useState('');
  const [addrTouchedSubmit, setAddrTouchedSubmit] = useState(false);
  const [showAreaSuggestions, setShowAreaSuggestions] = useState(false);

  const [ordersVisible, setOrdersVisible] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Quản lý Chi tiết sản phẩm & Đánh giá sao / Bình luận
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState(null);

  const isAdminUser = isAdminAccount(currentUser);

  useEffect(() => {
    loadSavedAccounts();
    loadFooterMembers();
    loadDeliveryAddresses();
    fetchProducts(null, 'Tất cả', '');
  }, []);

  useEffect(() => {
    if (!editingReviewId || !selectedProduct) return;
    const targetRev = (selectedProduct.reviews || []).find(
      (r) => String(r._id) === String(editingReviewId)
    );
    if (!targetRev || !canEditReview(currentUser, targetRev)) {
      setEditingReviewId(null);
      setComment('');
      setRating(5);
    }
  }, [currentUser, selectedProduct, editingReviewId]);

  useEffect(() => {
    if (!isAdminUser && productModalVisible) {
      setProductModalVisible(false);
      setEditingProduct(null);
    }
    if (!isAdminUser && memberModalVisible) {
      setMemberModalVisible(false);
      setEditingMember(null);
    }
  }, [isAdminUser, productModalVisible, memberModalVisible]);

  const loadDeliveryAddresses = async () => {
    try {
      const stored = await AsyncStorage.getItem(DELIVERY_ADDRESSES_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          fallbackAddresses = parsed;
          setDeliveryAddresses(parsed);
          const def = parsed.find((a) => a.isDefault) || parsed[0];
          setSelectedAddressId(def.id);
          return;
        }
      }
    } catch (e) {
      // Dùng danh sách mặc định nếu AsyncStorage lỗi
    }
    setDeliveryAddresses(fallbackAddresses);
  };

  const persistDeliveryAddresses = async (nextList, activeId = null) => {
    fallbackAddresses = nextList;
    setDeliveryAddresses(nextList);
    if (activeId) {
      setSelectedAddressId(activeId);
    }
    try {
      await AsyncStorage.setItem(
        DELIVERY_ADDRESSES_STORAGE_KEY,
        JSON.stringify(nextList)
      );
    } catch (e) {
      // Dùng fallback bộ nhớ tạm nếu native AsyncStorage không khả dụng
    }
  };

  const openAddressPickerModal = () => {
    if (!selectedAddressId && deliveryAddresses.length > 0) {
      const def = deliveryAddresses.find((a) => a.isDefault) || deliveryAddresses[0];
      setSelectedAddressId(def.id);
    }
    setAddressPickerVisible(true);
  };

  const openAddAddressModal = () => {
    setAddrRecipientName('');
    setAddrPhone('');
    setAddrAreaText('');
    setAddrDetailText('');
    setAddrTouchedSubmit(false);
    setShowAreaSuggestions(false);
    setAddAddressModalVisible(true);
  };

  const handleUseCurrentLocation = () => {
    setAddrAreaText(CURRENT_LOCATION_PRESET.area);
    if (!addrDetailText.trim()) {
      setAddrDetailText(CURRENT_LOCATION_PRESET.detailAddress);
    }
    setShowAreaSuggestions(false);
  };

  const isAddrNameValid = addrRecipientName.trim().length > 0;
  const isAddrPhoneValid = isValidVnPhone(addrPhone);
  const canSubmitNewAddress = isAddrNameValid && isAddrPhoneValid;

  const handleSaveNewAddress = async () => {
    setAddrTouchedSubmit(true);
    if (!canSubmitNewAddress) {
      return;
    }

    const cleanName = addrRecipientName.trim();
    const cleanPhone = addrPhone.trim();
    const cleanArea = addrAreaText.trim();
    const cleanDetail = addrDetailText.trim();
    const combinedFullAddress =
      composeFullAddress(cleanArea, cleanDetail) ||
      CURRENT_LOCATION_PRESET.subtitle;

    const newAddr = {
      id: `addr-${Date.now()}`,
      recipientName: cleanName,
      phone: cleanPhone,
      area: cleanArea,
      detailAddress: cleanDetail,
      fullAddress: combinedFullAddress,
      isDefault: true,
    };

    const updatedOldList = deliveryAddresses.map((item) => ({
      ...item,
      isDefault: false,
    }));

    const nextList = [newAddr, ...updatedOldList];
    await persistDeliveryAddresses(nextList, newAddr.id);
    setAddAddressModalVisible(false);
    Alert.alert('Đã lưu', 'Đã thêm địa chỉ nhận bánh mới.');
  };

  const loadFooterMembers = async () => {
    const defaultById = new Map(
      SCHOOL_FOOTER_CONFIG.members.map((m) => [m.id, m])
    );
    try {
      const stored = await AsyncStorage.getItem(FOOTER_MEMBERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const merged = parsed.map((m) => {
            const def = defaultById.get(m.id);
            return {
              ...def,
              ...m,
              image: m.image || def?.image || null,
            };
          });
          fallbackFooterMembers = merged;
          setFooterMembers(merged);
          return;
        }
      }
    } catch (e) {
      // Dùng fallback bộ nhớ tạm nếu native AsyncStorage không khả dụng
    }
    setFooterMembers(fallbackFooterMembers);
  };

  const persistFooterMembers = async (nextList) => {
    fallbackFooterMembers = nextList;
    setFooterMembers(nextList);
    try {
      await AsyncStorage.setItem(
        FOOTER_MEMBERS_STORAGE_KEY,
        JSON.stringify(nextList)
      );
    } catch (e) {
      // Dùng fallback bộ nhớ tạm nếu native AsyncStorage không khả dụng
    }
  };

  const applyPickedMemberAsset = (asset) => {
    if (!asset) return;
    const mime = asset.mimeType || 'image/jpeg';
    setMemberImageMime(mime);
    if (asset.base64) {
      setMemberImageInput(`data:${mime};base64,${asset.base64}`);
    } else {
      setMemberImageInput(asset.uri);
    }
  };

  const handlePickMemberFromLibrary = async () => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới có thể chọn ảnh thành viên.'
      );
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert(
        'Thiếu quyền truy cập',
        'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh thành viên.'
      );
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      applyPickedMemberAsset(result.assets[0]);
    }
  };

  const handleTakeMemberPhoto = async () => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới có thể chụp ảnh thành viên.'
      );
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert(
        'Thiếu quyền máy ảnh',
        'Vui lòng cấp quyền sử dụng máy ảnh để chụp ảnh thành viên.'
      );
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      applyPickedMemberAsset(result.assets[0]);
    }
  };

  const openMemberEditorModal = (member = null) => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới có quyền thêm hoặc sửa tên và ảnh thành viên.'
      );
    }
    if (member) {
      setEditingMember(member);
      setMemberNameInput(member.name || '');
      setMemberImageInput(member.image || null);
    } else {
      setEditingMember(null);
      setMemberNameInput('');
      setMemberImageInput(null);
    }
    setMemberImageMime('image/jpeg');
    setMemberModalVisible(true);
  };

  const handleSaveMemberInfo = async () => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới có quyền thêm hoặc sửa thành viên.'
      );
    }
    if (!memberNameInput.trim()) {
      return Alert.alert('Lỗi', 'Vui lòng nhập tên thành viên.');
    }

    let nextMembers;
    if (editingMember) {
      nextMembers = footerMembers.map((m) =>
        m.id === editingMember.id
          ? {
              ...m,
              name: memberNameInput.trim(),
              image: memberImageInput,
              imageMimeType: memberImageMime,
            }
          : m
      );
    } else {
      nextMembers = [
        ...footerMembers,
        {
          id: `member-${Date.now()}`,
          name: memberNameInput.trim(),
          image: memberImageInput,
          imageMimeType: memberImageMime,
        },
      ];
    }

    await persistFooterMembers(nextMembers);
    setMemberModalVisible(false);
    Alert.alert(
      'Thành công',
      editingMember
        ? 'Đã cập nhật tên và ảnh thành viên!'
        : 'Đã thêm thành viên mới vào chân trang!'
    );
  };

  const loadSavedAccounts = async () => {
    try {
      const stored = await AsyncStorage.getItem('SAVED_ACCOUNTS');
      const active = await AsyncStorage.getItem('CURRENT_USER');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          fallbackAccounts = parsed;
          setSavedAccounts(parsed);
        }
      } else if (fallbackAccounts.length > 0) {
        setSavedAccounts(fallbackAccounts);
      }

      if (active) {
        const parsedActive = JSON.parse(active);
        fallbackCurrentUser = parsedActive;
        setCurrentUser(parsedActive);
      } else if (fallbackCurrentUser) {
        setCurrentUser(fallbackCurrentUser);
      }
    } catch (e) {
      setSavedAccounts(fallbackAccounts);
      setCurrentUser(fallbackCurrentUser);
    }
  };

  const persistAccounts = async (list, activeUser) => {
    fallbackAccounts = list;
    fallbackCurrentUser = activeUser;
    try {
      await AsyncStorage.setItem('SAVED_ACCOUNTS', JSON.stringify(list));
      if (activeUser) {
        await AsyncStorage.setItem('CURRENT_USER', JSON.stringify(activeUser));
      } else {
        await AsyncStorage.removeItem('CURRENT_USER');
      }
    } catch (e) {
      // Dùng fallback bộ nhớ tạm nếu native AsyncStorage không khả dụng
    }
  };

  const getAccountKey = (acc) =>
    String(acc?.email || acc?.gmail || acc?.username || acc?._id || '')
      .trim()
      .toLowerCase();

  const handleSaveNewAccount = async (userObj, usedPassword = '') => {
    const newKey = getAccountKey(userObj);
    const existing = savedAccounts.find((acc) => getAccountKey(acc) === newKey);
    const enrichedUser = {
      ...userObj,
      savedPassword: usedPassword || existing?.savedPassword || userObj.savedPassword || '',
      lastLoginAt: Date.now(),
    };
    const filtered = savedAccounts.filter((acc) => getAccountKey(acc) !== newKey);
    const updatedList = [enrichedUser, ...filtered];
    setSavedAccounts(updatedList);
    setCurrentUser(enrichedUser);
    await persistAccounts(updatedList, enrichedUser);
  };

  const handleQuickLoginSavedAccount = async (acc) => {
    if (quickLoggingId) return;

    const accEmail = String(acc?.email || acc?.gmail || acc?.username || '')
      .trim()
      .toLowerCase();
    const accPassword = acc?.savedPassword || '';

    if (currentUser && getAccountKey(currentUser) === getAccountKey(acc)) {
      setAuthVisible(false);
      return;
    }

    if (!accEmail || !accPassword) {
      resetAuthForm();
      setEmail(accEmail);
      setAuthMode('login');
      Alert.alert(
        'Nhập mật khẩu',
        `Vui lòng nhập mật khẩu cho tài khoản ${accEmail}.`
      );
      return;
    }

    setQuickLoggingId(acc._id || accEmail);
    try {
      const data = await apiRequest('/auth/login', 'POST', {
        email: accEmail,
        gmail: accEmail,
        username: accEmail,
        password: accPassword,
      });
      const resolvedEmail = data.email || accEmail;
      const isDefaultAdmin =
        resolvedEmail.toLowerCase() === ADMIN_CONFIG.email.toLowerCase();
      const resolvedFullName =
        data.fullName ||
        acc.fullName ||
        (isDefaultAdmin ? ADMIN_CONFIG.fullName : 'Người dùng');

      await handleSaveNewAccount(
        {
          ...acc,
          ...data,
          email: resolvedEmail,
          fullName: resolvedFullName,
        },
        accPassword
      );
      resetAuthForm();
      setAuthVisible(false);
      Alert.alert(
        'Đăng nhập thành công',
        isDefaultAdmin
          ? `Xin chào Admin ${resolvedFullName}! Bạn đã mở quyền thêm, sửa, xóa bánh.`
          : `Xin chào ${resolvedFullName}!`
      );
    } catch (err) {
      resetAuthForm();
      setEmail(accEmail);
      setAuthMode('login');
      Alert.alert(
        'Cần xác nhận mật khẩu',
        `${err.message}. Vui lòng nhập lại mật khẩu cho ${accEmail}.`
      );
    } finally {
      setQuickLoggingId(null);
    }
  };

  const handleRemoveSavedAccount = (acc) => {
    const label = acc.email || acc.username || acc.fullName;
    Alert.alert(
      'Xóa tài khoản đã nhớ',
      `Gỡ "${label}" khỏi danh sách đăng nhập nhanh?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            const targetKey = getAccountKey(acc);
            const nextList = savedAccounts.filter(
              (item) => getAccountKey(item) !== targetKey
            );
            const nextCurrent =
              currentUser && getAccountKey(currentUser) === targetKey
                ? null
                : currentUser;
            setSavedAccounts(nextList);
            setCurrentUser(nextCurrent);
            await persistAccounts(nextList, nextCurrent);
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    if (!currentUser) return;
    Alert.alert('Đăng xuất', `Bạn muốn đăng xuất khỏi tài khoản ${currentUser.fullName}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          setCurrentUser(null);
          await persistAccounts(savedAccounts, null);
          Alert.alert('Đã đăng xuất', 'Bạn đã đăng xuất khỏi tài khoản.');
        },
      },
    ]);
  };

  const resetAuthForm = () => {
    setEmail('');
    setPassword('');
    setFullName('');
    setShowPassword(false);
  };

  const openLoginModal = () => {
    resetAuthForm();
    setAuthMode(savedAccounts.length > 0 ? 'accounts' : 'login');
    setAuthVisible(true);
  };

  const openAddAccountModal = () => {
    resetAuthForm();
    setAuthMode('accounts');
    setAuthVisible(true);
  };

  const handleLogin = async () => {
    const normalizedGmail = email.trim().toLowerCase();
    if (!normalizedGmail || !password.trim()) {
      return Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ Gmail và mật khẩu');
    }
    if (!isValidGmail(normalizedGmail)) {
      return Alert.alert(
        'Gmail chưa hợp lệ',
        'Vui lòng nhập địa chỉ Gmail có đuôi @gmail.com (VD: banhngot@gmail.com).'
      );
    }
    if (!isValidPassword(password)) {
      return Alert.alert(
        'Mật khẩu chưa hợp lệ',
        'Mật khẩu phải có ít nhất 1 chữ hoa (A-Z) và 1 chữ số (0-9) (VD: Banh123).'
      );
    }

    try {
      const data = await apiRequest('/auth/login', 'POST', {
        email: normalizedGmail,
        gmail: normalizedGmail,
        username: normalizedGmail,
        password,
      });
      const resolvedEmail = data.email || normalizedGmail;
      const isDefaultAdmin =
        resolvedEmail.toLowerCase() === ADMIN_CONFIG.email.toLowerCase();
      const resolvedFullName =
        data.fullName || (isDefaultAdmin ? ADMIN_CONFIG.fullName : 'Người dùng');

      await handleSaveNewAccount(
        {
          ...data,
          email: resolvedEmail,
          fullName: resolvedFullName,
        },
        password
      );
      resetAuthForm();
      setAuthVisible(false);
      Alert.alert(
        'Thành công',
        isDefaultAdmin
          ? `Xin chào Admin ${resolvedFullName}! Bạn đã mở quyền thêm, sửa, xóa bánh.`
          : `Xin chào ${resolvedFullName}!`
      );
    } catch (err) {
      Alert.alert('Đăng nhập thất bại', err.message);
    }
  };

  const handleRegister = async () => {
    const normalizedGmail = email.trim().toLowerCase();
    if (!fullName.trim() || !normalizedGmail || !password.trim()) {
      return Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ họ tên, Gmail và mật khẩu');
    }
    if (!isValidGmail(normalizedGmail)) {
      return Alert.alert(
        'Gmail chưa hợp lệ',
        'Gmail bắt buộc phải có đuôi @gmail.com (VD: banhngot@gmail.com).'
      );
    }
    if (!isValidPassword(password)) {
      return Alert.alert(
        'Mật khẩu chưa hợp lệ',
        'Mật khẩu phải có ít nhất 1 chữ hoa (A-Z) và 1 chữ số (0-9) (VD: Banh123).'
      );
    }

    try {
      const data = await apiRequest('/auth/register', 'POST', {
        fullName: fullName.trim(),
        email: normalizedGmail,
        gmail: normalizedGmail,
        username: normalizedGmail,
        password,
      });
      await handleSaveNewAccount(
        {
          ...data,
          email: data.email || normalizedGmail,
          fullName: data.fullName || fullName.trim(),
        },
        password
      );
      resetAuthForm();
      setAuthVisible(false);
      Alert.alert('Thành công', 'Đăng ký tài khoản Gmail thành công!');
    } catch (err) {
      Alert.alert('Đăng ký thất bại', err.message);
    }
  };

  const fetchProducts = async (
    keepSelectedId = null,
    categoryOverride = null,
    searchOverride = null
  ) => {
    const activeCategory = categoryOverride !== null ? categoryOverride : selectedCategory;
    const activeSearch = searchOverride !== null ? searchOverride : searchQuery;
    setRefreshing(true);
    try {
      const params = [];
      if (activeCategory && activeCategory !== 'Tất cả') {
        params.push(`category=${encodeURIComponent(activeCategory)}`);
      }
      if (activeSearch && activeSearch.trim()) {
        params.push(`search=${encodeURIComponent(activeSearch.trim())}`);
      }
      const query = params.length > 0 ? `?${params.join('&')}` : '';
      const data = await apiRequest(`/products${query}`, 'GET');
      setProducts(data);
      const targetId = keepSelectedId || selectedProduct?._id;
      if (targetId) {
        const updated = data.find((p) => p._id === targetId);
        if (updated) setSelectedProduct(updated);
      }
    } catch (err) {
      console.log('Lỗi tải sản phẩm:', err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    fetchProducts(null, cat, searchQuery);
  };

  const handleSearchChange = (text) => {
    setSearchQuery(text);
    fetchProducts(null, selectedCategory, text);
  };

  const fetchOrders = async () => {
    if (!currentUser) {
      return Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để xem lịch sử đơn hàng!');
    }
    setLoadingOrders(true);
    try {
      const data = await apiRequest(
        `/orders?userId=${encodeURIComponent(currentUser._id)}`,
        'GET'
      );
      setOrders(data);
    } catch (err) {
      Alert.alert('Lỗi tải đơn hàng', err.message);
    } finally {
      setLoadingOrders(false);
    }
  };

  const openOrdersModal = () => {
    if (!currentUser) {
      return Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để xem lịch sử đơn hàng!');
    }
    setOrdersVisible(true);
    fetchOrders();
  };

  const applyPickedAsset = (asset) => {
    if (!asset) return;
    const mime = asset.mimeType || 'image/jpeg';
    setProdImageMime(mime);
    if (asset.base64) {
      setProdImage(`data:${mime};base64,${asset.base64}`);
    } else {
      setProdImage(asset.uri);
    }
  };

  const handlePickFromLibrary = async () => {
    if (!isAdminUser) {
      return Alert.alert('Quyền Admin', 'Chỉ tài khoản Admin mới có quyền quản lý ảnh bánh.');
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert(
        'Thiếu quyền truy cập',
        'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh bánh.'
      );
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      applyPickedAsset(result.assets[0]);
    }
  };

  const handleTakePhoto = async () => {
    if (!isAdminUser) {
      return Alert.alert('Quyền Admin', 'Chỉ tài khoản Admin mới có quyền quản lý ảnh bánh.');
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert(
        'Thiếu quyền máy ảnh',
        'Vui lòng cấp quyền sử dụng máy ảnh để chụp ảnh bánh.'
      );
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      applyPickedAsset(result.assets[0]);
    }
  };

  const openAddProductModal = () => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Vui lòng đăng nhập tài khoản Admin để thêm bánh mới.'
      );
    }
    setEditingProduct(null);
    setProdName('');
    setProdPrice('');
    setProdImage('');
    setProdImageMime('image/jpeg');
    setProdCategory(selectedCategory !== 'Tất cả' ? selectedCategory : 'Bánh Tét');
    setProdDesc('');
    setProductModalVisible(true);
  };

  const openEditProductModal = (product) => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Vui lòng đăng nhập tài khoản Admin để sửa bánh.'
      );
    }
    setEditingProduct(product);
    setProdName(product.name);
    setProdPrice(String(product.price));
    setProdImage(product.image || '');
    setProdImageMime('image/jpeg');
    setProdCategory(product.category || 'Bánh Tét');
    setProdDesc(product.description || '');
    setProductModalVisible(true);
  };

  const handleSaveProduct = async () => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới được phép thêm hoặc cập nhật bánh.'
      );
    }
    if (!prodName.trim() || !prodPrice.trim() || !prodImage.trim()) {
      return Alert.alert(
        'Lỗi',
        'Vui lòng nhập tên bánh, giá và chọn hoặc chụp hình ảnh bánh'
      );
    }
    try {
      const payload = {
        name: prodName.trim(),
        price: Number(prodPrice),
        image: prodImage.trim(),
        imageMimeType: prodImageMime,
        category: prodCategory.trim() || 'Bánh Tét',
        description: prodDesc.trim(),
        adminEmail: currentUser?.email || ADMIN_CONFIG.email,
      };

      if (editingProduct) {
        await apiRequest(`/products/${editingProduct._id}`, 'PUT', payload);
        Alert.alert('Thành công', 'Đã cập nhật sản phẩm bánh!');
      } else {
        await apiRequest('/products', 'POST', payload);
        Alert.alert('Thành công', 'Đã thêm bánh mới lên MongoDB!');
      }
      setProductModalVisible(false);
      fetchProducts();
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  };

  const handleDeleteProduct = (product) => {
    if (!isAdminUser) {
      return Alert.alert(
        'Chỉ dành cho Admin',
        'Chỉ tài khoản Admin mới được phép xóa bánh.'
      );
    }
    Alert.alert('Xác nhận xóa', `Bạn có chắc muốn xóa "${product.name}"?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/products/${product._id}`, 'DELETE');
            fetchProducts();
          } catch (err) {
            Alert.alert('Lỗi', err.message);
          }
        },
      },
    ]);
  };

  const handleAddToCart = (product) => {
    const unitDiscountedPrice = getDiscountedUnitPrice(product.price);
    const bogo = isBuyOneGetOneCake(product);
    setCart((prev) => {
      const exist = prev.find((i) => i._id === product._id);
      if (exist) {
        return prev.map((i) =>
          i._id === product._id
            ? {
                ...i,
                price: Number(product.price),
                discountedPrice: unitDiscountedPrice,
                buyOneGetOne: bogo,
                quantity: i.quantity + 1,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          ...product,
          price: Number(product.price),
          discountedPrice: unitDiscountedPrice,
          buyOneGetOne: bogo,
          quantity: 1,
        },
      ];
    });
    const promoNote = bogo
      ? ' (Mua 1 Tặng 1: tặng thêm +1 chiếc miễn phí!)'
      : ' (Đã giảm 5%)';
    Alert.alert('Đã thêm', `Đã thêm "${product.name}" vào giỏ hàng${promoNote}!`);
  };

  const handleUpdateQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item._id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleDetailQtyChange = (delta) => {
    if (!selectedProduct) return;
    const exist = cart.find((i) => i._id === selectedProduct._id);
    if (!exist) {
      if (delta > 0) {
        setCart((prev) => [
          ...prev,
          {
            ...selectedProduct,
            price: Number(selectedProduct.price),
            discountedPrice: getDiscountedUnitPrice(selectedProduct.price),
            buyOneGetOne: isBuyOneGetOneCake(selectedProduct),
            quantity: 1,
          },
        ]);
      }
      return;
    }
    handleUpdateQty(selectedProduct._id, delta);
  };

  const handleOpenSchoolFacebook = async () => {
    try {
      await Linking.openURL(SCHOOL_FOOTER_CONFIG.facebookUrl);
    } catch (err) {
      Alert.alert('Không thể mở liên kết', SCHOOL_FOOTER_CONFIG.facebookUrl);
    }
  };

  const renderSchoolFooter = () => (
    <View style={styles.schoolFooter}>
      <View style={styles.membersRow}>
        {footerMembers.map((member) => {
          const avatarSource = resolveMemberAvatarSource(member.image);
          return (
            <View key={member.id} style={styles.memberCard}>
              <View style={styles.memberAvatarBox}>
                {avatarSource ? (
                  <Image
                    source={avatarSource}
                    style={styles.memberAvatarImg}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="person" size={26} color="#8D634B" />
                )}
              </View>
              <Text style={styles.memberName} numberOfLines={2}>
                {member.name}
              </Text>
              {isAdminUser && (
                <TouchableOpacity
                  style={styles.memberEditMiniBtn}
                  onPress={() => openMemberEditorModal(member)}
                >
                  <Ionicons name="create-outline" size={13} color="#C2411A" />
                  <Text style={styles.memberEditMiniText}>Sửa</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>

      {isAdminUser && (
        <TouchableOpacity
          style={styles.footerAdminEditBtn}
          onPress={() => openMemberEditorModal(null)}
        >
          <Ionicons name="person-add-outline" size={16} color="#fff" />
          <Text style={styles.footerAdminEditText}>Thêm ảnh & tên thành viên</Text>
        </TouchableOpacity>
      )}

      <View style={styles.footerBottomBar}>
        <Text style={styles.footerCopyrightText}>
          {SCHOOL_FOOTER_CONFIG.copyright}
        </Text>
        <TouchableOpacity
          style={styles.fbLetterBtn}
          onPress={handleOpenSchoolFacebook}
          activeOpacity={0.8}
          accessibilityLabel="Facebook Trường Cao Đẳng Bách Khoa Sài Gòn"
        >
          <Text style={styles.fbLetterText}>f</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const originalCartTotal = cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * item.quantity,
    0
  );
  const totalAmount = cart.reduce(
    (sum, item) =>
      sum +
      (item.discountedPrice ?? getDiscountedUnitPrice(item.price)) * item.quantity,
    0
  );
  const fivePercentSavedAmount = Math.max(0, originalCartTotal - totalAmount);

  const totalPaidItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const totalFreeBonusItems = cart.reduce(
    (sum, item) =>
      sum +
      ((item.buyOneGetOne ?? isBuyOneGetOneCake(item)) ? item.quantity : 0),
    0
  );
  const totalCartItems = totalPaidItems + totalFreeBonusItems;

  const activeDeliveryAddress =
    deliveryAddresses.find((a) => a.id === selectedAddressId) ||
    deliveryAddresses.find((a) => a.isDefault) ||
    deliveryAddresses[0] ||
    null;

  const transferRef = `BANH-${String(
    currentUser?.email || currentUser?.username || 'KHACH'
  )
    .split('@')[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()}`;

  const qrImageUrl = buildVietQrImageUrl({
    amount: totalAmount,
    addInfo: transferRef,
  });

  const qrImageSource = USE_LOCAL_QR_IMAGE
    ? LOCAL_QR_IMAGE_SOURCE
    : { uri: qrImageUrl };

  const submitOrder = async (chosenAddress) => {
    const items = cart.map((item) => {
      const unitPrice = item.discountedPrice ?? getDiscountedUnitPrice(item.price);
      const isBogo = item.buyOneGetOne ?? isBuyOneGetOneCake(item);
      return {
        productId: item._id,
        name: isBogo
          ? `${item.name} (Mua 1 Tặng 1 - Tặng thêm ${item.quantity})`
          : item.name,
        originalPrice: Number(item.price || 0),
        price: unitPrice,
        quantity: item.quantity,
        freeBonusQuantity: isBogo ? item.quantity : 0,
        discountPercent: 5,
      };
    });
    const methodLabel = formatPaymentMethodLabel(paymentMethod);
    await apiRequest('/orders', 'POST', {
      userId: currentUser._id,
      username: currentUser.email || currentUser.username,
      items,
      deliveryAddress: chosenAddress,
      originalAmount: originalCartTotal,
      discountAmount: fivePercentSavedAmount,
      totalAmount,
      paymentMethod: methodLabel,
      paymentStatus:
        paymentMethod === 'transfer'
          ? 'Chờ xác nhận chuyển khoản'
          : 'Thanh toán khi nhận hàng',
      bankTransferInfo:
        paymentMethod === 'transfer'
          ? {
              bankId: BANK_CONFIG.bankId,
              bankDisplayName: BANK_CONFIG.bankDisplayName,
              branchName: BANK_CONFIG.branchName,
              accountNo: BANK_CONFIG.accountNo,
              accountName: BANK_CONFIG.accountName,
              addInfo: transferRef,
              qrUrl: USE_LOCAL_QR_IMAGE ? 'local://maqr.jpg' : qrImageUrl,
            }
          : null,
    });
    setCart([]);
    setAddressPickerVisible(false);
    setCartVisible(false);
    Alert.alert(
      'Đặt hàng thành công!',
      `Người nhận: ${chosenAddress.recipientName} (${chosenAddress.phone})\nĐịa chỉ: ${chosenAddress.fullAddress}\nHình thức: ${methodLabel}\nĐã giảm 5% từ giá gốc (-${fivePercentSavedAmount.toLocaleString()} đ)${
        totalFreeBonusItems > 0 ? `\nQuà tặng: +${totalFreeBonusItems} bánh miễn phí` : ''
      }\nTổng tiền: ${totalAmount.toLocaleString()} đ\nĐơn hàng đã được lưu lên MongoDB.`
    );
  };

  // Bấm "Đặt mua ngay" -> Mở modal Chọn địa chỉ (có nút + Thêm địa chỉ mới)
  const handleStartCheckout = () => {
    if (!currentUser) {
      return Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập trước khi Mua bánh!');
    }
    if (cart.length === 0) {
      return Alert.alert('Giỏ hàng trống', 'Hãy chọn bánh trước khi mua!');
    }
    openAddressPickerModal();
  };

  const handleConfirmAddressAndOrder = async () => {
    if (!activeDeliveryAddress) {
      openAddAddressModal();
      return;
    }

    if (paymentMethod === 'transfer') {
      return Alert.alert(
        'Xác nhận chuyển khoản VietinBank',
        `Giao tới: ${activeDeliveryAddress.recipientName} - ${activeDeliveryAddress.fullAddress}\nNgân hàng: ${BANK_CONFIG.bankDisplayName}\nSTK: ${BANK_CONFIG.accountNo}\nChủ TK: ${BANK_CONFIG.accountName}\nSố tiền: ${totalAmount.toLocaleString()} đ\nNội dung: ${transferRef}`,
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Đã chuyển khoản & Mua',
            onPress: async () => {
              try {
                await submitOrder(activeDeliveryAddress);
              } catch (err) {
                Alert.alert('Lỗi đặt hàng', err.message);
              }
            },
          },
        ]
      );
    }

    try {
      await submitOrder(activeDeliveryAddress);
    } catch (err) {
      Alert.alert('Lỗi đặt hàng', err.message);
    }
  };

  const handleSendReview = async () => {
    if (!currentUser) {
      return Alert.alert('Thông báo', 'Vui lòng đăng nhập để viết đánh giá!');
    }
    if (!comment.trim()) {
      return Alert.alert('Thông báo', 'Vui lòng nhập nội dung bình luận!');
    }
    if (!selectedProduct) return;

    try {
      if (editingReviewId) {
        const targetReview = (selectedProduct.reviews || []).find(
          (r) => String(r._id) === String(editingReviewId)
        );
        if (!canEditReview(currentUser, targetReview)) {
          setEditingReviewId(null);
          return Alert.alert(
            'Không có quyền sửa',
            'Chỉ tài khoản đã viết bình luận này mới được sửa!'
          );
        }

        await apiRequest(
          `/products/${selectedProduct._id}/reviews/${editingReviewId}`,
          'PUT',
          {
            userId: currentUser._id,
            rating,
            comment: comment.trim(),
          }
        );
        setEditingReviewId(null);
        Alert.alert('Thành công', 'Đã cập nhật bình luận của bạn!');
      } else {
        await apiRequest(`/products/${selectedProduct._id}/reviews`, 'POST', {
          userId: currentUser._id,
          username: currentUser.fullName,
          rating,
          comment: comment.trim(),
        });
        Alert.alert('Thành công', 'Cảm ơn bạn đã đánh giá!');
      }
      setComment('');
      setRating(5);
      fetchProducts(selectedProduct._id);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  };

  const startEditReview = (rev) => {
    if (!canEditReview(currentUser, rev)) {
      return Alert.alert(
        'Không có quyền sửa',
        'Chỉ tài khoản đã viết bình luận này mới được sửa!'
      );
    }
    setEditingReviewId(rev._id);
    setRating(rev.rating);
    setComment(rev.comment);
  };

  const openProductDetail = (product) => {
    setEditingReviewId(null);
    setComment('');
    setRating(5);
    setSelectedProduct(product);
  };

  const otherProducts = selectedProduct
    ? products
        .filter((p) => p._id !== selectedProduct._id)
        .sort((a, b) => {
          const aSame = a.category === selectedProduct.category ? 0 : 1;
          const bSame = b.category === selectedProduct.category ? 0 : 1;
          return aSame - bSame;
        })
    : [];

  const selectedStats = getRatingStats(selectedProduct);
  const selectedCartItem = selectedProduct
    ? cart.find((i) => i._id === selectedProduct._id)
    : null;
  const selectedQty = selectedCartItem ? selectedCartItem.quantity : 0;
  const selectedOriginalPrice = Number(selectedProduct?.price || 0);
  const selectedDiscountedPrice = getDiscountedUnitPrice(selectedOriginalPrice);
  const selectedIsBogo = selectedProduct ? isBuyOneGetOneCake(selectedProduct) : false;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#9E3111" />

      {/* HEADER ARTISAN */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Ionicons name="cafe" size={20} color="#FFE8D6" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRoleRow}>
                <Text style={styles.shopTitle}>Tiệm Bánh Ngọt</Text>
                {isAdminUser && (
                  <View style={styles.adminPill}>
                    <Ionicons name="shield-checkmark" size={11} color="#1F6E43" />
                    <Text style={styles.adminPillText}>Admin</Text>
                  </View>
                )}
              </View>
              <Text style={styles.userStatus} numberOfLines={1}>
                {currentUser
                  ? `${currentUser.fullName} · ${currentUser.email || currentUser.username}`
                  : savedAccounts.length > 0
                  ? `${savedAccounts.length} tài khoản đã nhớ · Chạm Đăng nhập để chọn`
                  : 'Bánh tươi mỗi ngày · Chưa đăng nhập'}
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.cartBtn} onPress={() => setCartVisible(true)}>
            <Ionicons name="bag-handle" size={20} color="#C2411A" />
            {totalCartItems > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalCartItems}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.headerActionBar}>
          {currentUser ? (
            <TouchableOpacity style={styles.headerLogoutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={15} color="#fff" />
              <Text style={styles.headerBtnText}>Đăng xuất</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.headerLoginBtn} onPress={openLoginModal}>
              <Ionicons name="log-in-outline" size={15} color="#fff" />
              <Text style={styles.headerBtnText}>Đăng nhập</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.headerAddAccBtn} onPress={openAddAccountModal}>
            <Ionicons name="person-add-outline" size={15} color="#fff" />
            <Text style={styles.headerBtnText}>Tài khoản</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.headerOrdersBtn} onPress={openOrdersModal}>
            <Ionicons name="receipt-outline" size={15} color="#fff" />
            <Text style={styles.headerBtnText}>Đơn mua</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* BANNER KHUYẾN MÃI: GIẢM 5% TẤT CẢ BÁNH & MUA 1 TẶNG 1 TART TRỨNG / SU KEM */}
      <View style={styles.promoBanner}>
        <View style={styles.promoRow}>
          <View style={styles.promoChipDiscount}>
            <Ionicons name="pricetag" size={13} color="#C2411A" />
            <Text style={styles.promoChipDiscountText}>Giảm 5% tất cả bánh</Text>
          </View>
          <View style={styles.promoChipBogo}>
            <Ionicons name="gift" size={13} color="#1F6E43" />
            <Text style={styles.promoChipBogoText}>Mua 1 Tặng 1 Tart Trứng & Su Kem</Text>
          </View>
        </View>
        <Text style={styles.promoSubText}>
          Mọi bánh đều giảm ngay 5% từ giá gốc · Tart Trứng & Su Kem tặng thêm 1 bánh miễn phí khi mua 1.
        </Text>
      </View>

      {/* THANH TÌM KIẾM BÁNH */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={19} color="#8D634B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm tên bánh, hương vị hoặc loại bánh..."
          placeholderTextColor="#A88977"
          value={searchQuery}
          onChangeText={handleSearchChange}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => handleSearchChange('')}>
            <Ionicons name="close-circle" size={19} color="#8D634B" />
          </TouchableOpacity>
        )}
      </View>

      {/* NÚT THÊM SẢN PHẨM — CHỈ HIỂN THỊ KHI ĐĂNG NHẬP ĐÚNG TÀI KHOẢN ADMIN */}
      {isAdminUser && (
        <TouchableOpacity style={styles.addProductBtn} onPress={openAddProductModal}>
          <Ionicons name="add-circle-outline" size={20} color="#fff" />
          <Text style={styles.addProductText}>Thêm Bánh Mới</Text>
        </TouchableOpacity>
      )}

      {/* THANH LỌC THEO LOẠI BÁNH */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => handleSelectCategory(cat)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* DANH SÁCH BÁNH */}
      <FlatList
        data={products}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        ListFooterComponent={renderSchoolFooter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchProducts()}
            tintColor="#C2411A"
            colors={['#C2411A']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="restaurant-outline" size={34} color="#A88977" />
            <Text style={styles.emptyList}>
              {searchQuery.trim()
                ? `Không tìm thấy bánh phù hợp với "${searchQuery.trim()}".`
                : selectedCategory === 'Tất cả'
                ? isAdminUser
                  ? 'Chưa có bánh nào. Vuốt xuống để tải danh sách bánh từ MongoDB hoặc bấm "Thêm Bánh Mới"!'
                  : 'Chưa có bánh nào. Vuốt xuống để tải danh sách bánh mới từ tiệm.'
                : `Chưa có bánh nào thuộc mục "${selectedCategory}".`}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const stats = getRatingStats(item);
          const originalPrice = Number(item.price || 0);
          const discountedPrice = getDiscountedUnitPrice(originalPrice);
          const isBogo = isBuyOneGetOneCake(item);

          return (
            <View style={styles.card}>
              <TouchableOpacity
                style={styles.cardImgWrap}
                onPress={() => openProductDetail(item)}
                activeOpacity={0.9}
              >
                <Image
                  source={{ uri: resolveImageUri(item.image) }}
                  style={styles.cardImg}
                  resizeMode="cover"
                />
                <View style={styles.saleBadgeCorner}>
                  <Text style={styles.saleBadgeText}>-5%</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.cardBody}>
                <TouchableOpacity onPress={() => openProductDetail(item)} activeOpacity={0.85}>
                  <View style={styles.cardMetaTop}>
                    {item.category ? (
                      <View style={styles.categoryPill}>
                        <Text style={styles.cardCategory}>{item.category}</Text>
                      </View>
                    ) : null}
                    <View style={styles.ratingPill}>
                      <Ionicons name="star" size={12} color="#D97706" />
                      <Text style={styles.cardRatingText}>
                        {stats.avg} ({stats.count})
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.name}
                  </Text>

                  <View style={styles.priceRow}>
                    <Text style={styles.cardPrice}>
                      {discountedPrice.toLocaleString()} VNĐ
                    </Text>
                    <Text style={styles.originalPriceStrike}>
                      {originalPrice.toLocaleString()} đ
                    </Text>
                  </View>

                  {isBogo && (
                    <View style={styles.bogoTagBadge}>
                      <Ionicons name="gift-outline" size={12} color="#1F6E43" />
                      <Text style={styles.bogoTagText}>Mua 1 Tặng 1</Text>
                    </View>
                  )}

                  {item.description ? (
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                </TouchableOpacity>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.addCartBtn}
                    onPress={() => handleAddToCart(item)}
                  >
                    <Text style={styles.addCartText}>+ Giỏ hàng</Text>
                  </TouchableOpacity>
                </View>

                {/* NÚT SỬA & XÓA — CHỈ HIỂN THỊ KHI ĐĂNG NHẬP ĐÚNG TÀI KHOẢN ADMIN */}
                {isAdminUser && (
                  <View style={styles.manageRow}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openEditProductModal(item)}
                    >
                      <Ionicons name="create-outline" size={15} color="#fff" />
                      <Text style={styles.manageBtnText}>Sửa</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteProduct(item)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#fff" />
                      <Text style={styles.manageBtnText}>Xóa</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* MODAL THÊM / SỬA ẢNH & TÊN THÀNH VIÊN — CHỈ DÀNH CHO ADMIN */}
      <Modal
        visible={memberModalVisible && isAdminUser}
        animationType="slide"
        transparent
      >
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingMember ? 'Sửa Ảnh & Tên Thành Viên' : 'Thêm Thành Viên Mới'}
              </Text>
              <TouchableOpacity
                onPress={() => setMemberModalVisible(false)}
                style={styles.topIconBtn}
              >
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Tên thành viên"
              placeholderTextColor="#A88977"
              value={memberNameInput}
              onChangeText={setMemberNameInput}
            />

            <Text style={styles.subLabel}>Hình ảnh thành viên</Text>
            <View style={styles.photoActionRow}>
              <TouchableOpacity
                style={styles.photoPickerBtn}
                onPress={handlePickMemberFromLibrary}
              >
                <Ionicons name="images-outline" size={18} color="#C2411A" />
                <Text style={styles.photoPickerText}>Thư viện ảnh</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cameraPickerBtn}
                onPress={handleTakeMemberPhoto}
              >
                <Ionicons name="camera-outline" size={18} color="#1F6E43" />
                <Text style={styles.cameraPickerText}>Chụp ảnh</Text>
              </TouchableOpacity>
            </View>

            {memberImageInput ? (
              <View style={styles.previewBox}>
                <Image
                  source={resolveMemberAvatarSource(memberImageInput)}
                  style={styles.memberPreviewCircle}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removePhotoBtn}
                  onPress={() => setMemberImageInput(null)}
                >
                  <Ionicons name="trash-outline" size={15} color="#DC2626" />
                  <Text style={styles.removePhotoText}>Xóa ảnh đã chọn</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="person-circle-outline" size={28} color="#A88977" />
                <Text style={styles.photoPlaceholderText}>
                  Chưa có ảnh thành viên. Hãy chọn từ thư viện hoặc chụp ảnh mới.
                </Text>
              </View>
            )}

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.closeFooterBtn}
                onPress={() => setMemberModalVisible(false)}
              >
                <Text style={styles.closeFooterText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveGreenBtn} onPress={handleSaveMemberInfo}>
                <Text style={styles.primaryBtnText}>Lưu thành viên</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL CHỌN ĐỊA CHỈ GIAO HÀNG */}
      <Modal visible={addressPickerVisible} animationType="slide" transparent>
        <View style={styles.bottomOverlay}>
          <View style={styles.addressSheetBox}>
            <View style={styles.cartHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.addressSheetTitle}>Chọn địa chỉ</Text>
              <TouchableOpacity
                onPress={() => setAddressPickerVisible(false)}
                style={styles.topIconBtn}
              >
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {deliveryAddresses.map((addr) => {
                const isSelected = addr.id === selectedAddressId;
                return (
                  <TouchableOpacity
                    key={addr.id}
                    style={[
                      styles.addressCard,
                      isSelected && styles.addressCardSelected,
                    ]}
                    onPress={() => setSelectedAddressId(addr.id)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.addressRecipient}>{addr.recipientName}</Text>
                      <Text style={styles.addressPhone}>
                        {maskPhoneNumber(addr.phone)}
                      </Text>
                      <Text style={styles.addressLineText}>{addr.fullAddress}</Text>
                      {addr.isDefault && (
                        <View style={styles.defaultAddrTag}>
                          <Text style={styles.defaultAddrTagText}>Mặc định</Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.addNewAddressBtn}
              onPress={openAddAddressModal}
              activeOpacity={0.85}
            >
              <Text style={styles.addNewAddressBtnText}>+ Thêm địa chỉ mới</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirmOrderAddressBtn}
              onPress={handleConfirmAddressAndOrder}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmOrderAddressBtnText}>
                Xác nhận đặt hàng · {totalAmount.toLocaleString()} đ
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL THÊM ĐỊA CHỈ MỚI */}
      <Modal visible={addAddressModalVisible} animationType="slide">
        <View style={styles.newAddrScreen}>
          <View style={styles.newAddrTopBar}>
            <TouchableOpacity
              style={styles.newAddrBackBtn}
              onPress={() => setAddAddressModalVisible(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="chevron-back" size={26} color="#18181B" />
            </TouchableOpacity>
            <Text style={styles.newAddrTopTitle}>Thêm địa chỉ mới</Text>
            <View style={{ width: 32 }} />
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.newAddrScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* TÊN */}
            <Text style={styles.newAddrFieldLabel}>Tên</Text>
            <TextInput
              style={[
                styles.newAddrInput,
                addrTouchedSubmit && !isAddrNameValid && styles.newAddrInputError,
              ]}
              placeholder="Họ và tên"
              placeholderTextColor="#9CA3AF"
              value={addrRecipientName}
              onChangeText={setAddrRecipientName}
            />
            {addrTouchedSubmit && !isAddrNameValid && (
              <View style={styles.newAddrErrorRow}>
                <Ionicons name="warning" size={14} color="#DC2626" />
                <Text style={styles.newAddrErrorText}>Nhập tên đầy đủ của bạn</Text>
              </View>
            )}

            {/* SỐ ĐIỆN THOẠI */}
            <Text style={[styles.newAddrFieldLabel, { marginTop: 14 }]}>
              Số điện thoại
            </Text>
            <View
              style={[
                styles.newAddrPhoneRow,
                addrTouchedSubmit && !isAddrPhoneValid && styles.newAddrInputError,
              ]}
            >
              <View style={styles.newAddrCountryCode}>
                <Text style={styles.newAddrCountryText}>VN +84</Text>
                <Ionicons name="chevron-down" size={15} color="#4B5563" />
              </View>
              <View style={styles.newAddrPhoneDivider} />
              <TextInput
                style={styles.newAddrPhoneInput}
                placeholder="Nhập số điện thoại hợp lệ"
                placeholderTextColor="#9CA3AF"
                value={addrPhone}
                onChangeText={setAddrPhone}
                keyboardType="phone-pad"
              />
            </View>
            {addrTouchedSubmit && !isAddrPhoneValid && (
              <View style={styles.newAddrErrorRow}>
                <Ionicons name="warning" size={14} color="#DC2626" />
                <Text style={styles.newAddrErrorText}>
                  Nhập số điện thoại hợp lệ
                </Text>
              </View>
            )}

            {/* ĐỊA CHỈ */}
            <Text style={[styles.newAddrFieldLabel, { marginTop: 14 }]}>Địa chỉ</Text>
            <TouchableOpacity
              style={styles.newAddrSelectBox}
              onPress={() => setShowAreaSuggestions((prev) => !prev)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.newAddrSelectText,
                  !addrAreaText && styles.newAddrPlaceholderText,
                ]}
                numberOfLines={1}
              >
                {addrAreaText || 'Chọn địa chỉ'}
              </Text>
              <Ionicons
                name={showAreaSuggestions ? 'chevron-up' : 'chevron-forward'}
                size={20}
                color="#4B5563"
              />
            </TouchableOpacity>

            <TextInput
              style={[styles.newAddrInput, { marginTop: 8 }]}
              placeholder="Hoặc nhập Tỉnh/Thành, Quận/Huyện, Phường/Xã"
              placeholderTextColor="#9CA3AF"
              value={addrAreaText}
              onChangeText={setAddrAreaText}
            />

            {showAreaSuggestions && (
              <View style={styles.areaSuggestionBox}>
                {QUICK_AREA_SUGGESTIONS.map((areaItem) => (
                  <TouchableOpacity
                    key={areaItem}
                    style={styles.areaSuggestionItem}
                    onPress={() => {
                      setAddrAreaText(areaItem);
                      setShowAreaSuggestions(false);
                    }}
                  >
                    <Text style={styles.areaSuggestionText}>{areaItem}</Text>
                    {addrAreaText === areaItem && (
                      <Ionicons name="checkmark" size={18} color="#E11D48" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* VỊ TRÍ HIỆN TẠI */}
            <View style={styles.currentLocCard}>
              <Text style={styles.currentLocCaption}>Vị trí hiện tại</Text>
              <View style={styles.currentLocBodyRow}>
                <View style={styles.currentLocPinCircle}>
                  <Ionicons name="location" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.currentLocTitle}>
                    {CURRENT_LOCATION_PRESET.title}
                  </Text>
                  <Text style={styles.currentLocSub}>
                    {CURRENT_LOCATION_PRESET.subtitle}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.useCurrentLocBtn}
                onPress={handleUseCurrentLocation}
                activeOpacity={0.8}
              >
                <Text style={styles.useCurrentLocBtnText}>Sử dụng vị trí của tôi</Text>
              </TouchableOpacity>
            </View>

            {/* CHI TIẾT ĐỊA CHỈ */}
            <Text style={[styles.newAddrFieldLabel, { marginTop: 14 }]}>
              Chi tiết địa chỉ
            </Text>
            <TextInput
              style={styles.newAddrInput}
              placeholder="Nhập các chi tiết khác (không bắt buộc)"
              placeholderTextColor="#9CA3AF"
              value={addrDetailText}
              onChangeText={setAddrDetailText}
            />

            <Text style={styles.privacyConsentText}>
              Nhấp vào Lưu nghĩa là bạn xác nhận đã đọc{' '}
              <Text style={styles.privacyConsentBold}>Chính sách quyền riêng tư.</Text>
            </Text>
          </ScrollView>

          <View style={styles.newAddrBottomBar}>
            <TouchableOpacity
              style={[
                styles.newAddrSaveBtn,
                canSubmitNewAddress
                  ? styles.newAddrSaveBtnActive
                  : styles.newAddrSaveBtnDisabled,
              ]}
              onPress={handleSaveNewAddress}
              activeOpacity={0.85}
            >
              <Text style={styles.newAddrSaveBtnText}>Lưu</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL LỊCH SỬ ĐƠN HÀNG ĐÃ MUA */}
      <Modal visible={ordersVisible} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Lịch Sử Đơn Hàng</Text>
              <TouchableOpacity onPress={() => setOrdersVisible(false)} style={styles.topIconBtn}>
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={orders}
              keyExtractor={(item) => item._id}
              style={{ maxHeight: 360 }}
              refreshing={loadingOrders}
              onRefresh={fetchOrders}
              ListEmptyComponent={
                <Text style={styles.emptySmall}>
                  {loadingOrders
                    ? 'Đang tải danh sách đơn hàng...'
                    : 'Bạn chưa có đơn hàng nào.'}
                </Text>
              }
              renderItem={({ item, index }) => (
                <View style={styles.orderCard}>
                  <View style={styles.reviewTop}>
                    <Text style={styles.accName}>Đơn #{orders.length - index}</Text>
                    <Text style={styles.cardPrice}>
                      {Number(item.totalAmount || 0).toLocaleString()} đ
                    </Text>
                  </View>
                  {item.deliveryAddress ? (
                    <Text style={styles.orderAddressText}>
                      Giao tới: {item.deliveryAddress.recipientName} ({item.deliveryAddress.phone}) ·{' '}
                      {item.deliveryAddress.fullAddress}
                    </Text>
                  ) : null}
                  {Number(item.discountAmount || 0) > 0 && (
                    <Text style={styles.orderDiscountText}>
                      Đã giảm 5% từ giá gốc: -{Number(item.discountAmount).toLocaleString()} đ
                    </Text>
                  )}
                  <Text style={styles.orderPaymentText}>
                    Thanh toán: {formatPaymentMethodLabel(item.paymentMethod)}
                  </Text>
                  {item.createdAt ? (
                    <Text style={styles.orderDate}>
                      Ngày đặt: {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </Text>
                  ) : null}
                  {(item.items || []).map((prod, idx) => (
                    <Text key={`${item._id}-${idx}`} style={styles.orderItemText}>
                      • {prod.name} x{prod.quantity} ({Number(prod.price).toLocaleString()} đ)
                    </Text>
                  ))}
                </View>
              )}
            />

            <TouchableOpacity
              style={styles.bigCloseBtn}
              onPress={() => setOrdersVisible(false)}
            >
              <Text style={styles.bigCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL TÀI KHOẢN */}
      <Modal visible={authVisible} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {authMode === 'accounts'
                  ? 'Tài Khoản Đã Đăng Nhập'
                  : authMode === 'login'
                  ? 'Đăng Nhập Gmail'
                  : 'Đăng Ký Gmail'}
              </Text>
              <TouchableOpacity onPress={() => setAuthVisible(false)} style={styles.topIconBtn}>
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            {authMode === 'accounts' && (
              <View>
                <Text style={styles.subLabel}>
                  Chạm vào tài khoản đã đăng nhập để vào ngay:
                </Text>
                <FlatList
                  data={savedAccounts}
                  keyExtractor={(item, idx) => getAccountKey(item) || String(idx)}
                  style={{ maxHeight: 220 }}
                  ListEmptyComponent={
                    <Text style={styles.emptySmall}>
                      Chưa có tài khoản nào từng đăng nhập trên máy.
                    </Text>
                  }
                  renderItem={({ item }) => {
                    const isActive =
                      currentUser && getAccountKey(currentUser) === getAccountKey(item);
                    const itemIsAdmin = isAdminAccount(item);
                    const isBusy =
                      quickLoggingId === (item._id || getAccountKey(item));
                    return (
                      <View
                        style={[
                          styles.accountItem,
                          isActive && styles.activeAccount,
                        ]}
                      >
                        <TouchableOpacity
                          style={styles.accountSelectArea}
                          onPress={() => handleQuickLoginSavedAccount(item)}
                          disabled={!!quickLoggingId}
                          activeOpacity={0.75}
                        >
                          <View style={styles.accountAvatarBadge}>
                            <Ionicons
                              name={itemIsAdmin ? 'shield-checkmark' : 'person'}
                              size={18}
                              color={isActive ? '#1F6E43' : '#C2411A'}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.accName} numberOfLines={1}>
                              {item.fullName} {itemIsAdmin ? '· Admin' : ''}
                            </Text>
                            <Text style={styles.accUser} numberOfLines={1}>
                              {item.email || item.username}
                            </Text>
                            <Text style={styles.quickLoginHint}>
                              {isBusy
                                ? 'Đang đăng nhập...'
                                : isActive
                                ? 'Đang sử dụng · Chạm để đóng'
                                : 'Chạm để đăng nhập ngay'}
                            </Text>
                          </View>
                          {isActive && (
                            <Ionicons
                              name="checkmark-circle"
                              size={22}
                              color="#1F6E43"
                            />
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.removeSavedAccBtn}
                          onPress={() => handleRemoveSavedAccount(item)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={18}
                            color="#DC2626"
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  }}
                />

                <View style={styles.authStack}>
                  <TouchableOpacity
                    style={styles.authAddAccountBtn}
                    onPress={() => {
                      resetAuthForm();
                      setAuthMode('login');
                    }}
                  >
                    <Text style={styles.authAddAccountBtnText}>
                      + Đăng nhập tài khoản khác
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.authRegisterBtn}
                    onPress={() => {
                      resetAuthForm();
                      setAuthMode('register');
                    }}
                  >
                    <Text style={styles.authRegisterBtnText}>
                      Đăng ký tài khoản mới
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {authMode === 'login' && (
              <View>
                <TextInput
                  style={styles.input}
                  placeholder="Gmail (VD: tenban@gmail.com)"
                  placeholderTextColor="#A88977"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Text style={styles.passwordHint}>
                  Yêu cầu: Gmail có @gmail.com và mật khẩu có ít nhất 1 chữ hoa + 1 chữ số.
                </Text>
                <View style={styles.passwordInputWrapper}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Mật khẩu (VD: Banh123)"
                    placeholderTextColor="#A88977"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    style={styles.eyeBtn}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={21}
                      color="#7A5C4B"
                    />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.authActionBtn} onPress={handleLogin}>
                  <Text style={styles.authActionBtnText}>Đăng nhập & Nhớ tài khoản</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authRegisterBtn, { marginTop: 10 }]}
                  onPress={() => {
                    resetAuthForm();
                    setAuthMode('register');
                  }}
                >
                  <Text style={styles.authRegisterBtnText}>Đăng ký tài khoản mới</Text>
                </TouchableOpacity>
                {savedAccounts.length > 0 && (
                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => {
                      setShowPassword(false);
                      setAuthMode('accounts');
                    }}
                  >
                    <Text style={styles.linkText}>
                      Tài khoản đã đăng nhập ({savedAccounts.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {authMode === 'register' && (
              <View>
                <TextInput
                  style={styles.input}
                  placeholder="Họ và tên"
                  placeholderTextColor="#A88977"
                  value={fullName}
                  onChangeText={setFullName}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Gmail (VD: tenban@gmail.com)"
                  placeholderTextColor="#A88977"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Text style={styles.passwordHint}>
                  Gmail bắt buộc có @gmail.com; mật khẩu phải có ít nhất 1 chữ hoa (A-Z) và 1 chữ số (0-9).
                </Text>
                <View style={styles.passwordInputWrapper}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Mật khẩu (VD: Banh123)"
                    placeholderTextColor="#A88977"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    style={styles.eyeBtn}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={21}
                      color="#7A5C4B"
                    />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.authActionBtn} onPress={handleRegister}>
                  <Text style={styles.authActionBtnText}>Đăng ký & Nhớ tài khoản</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authRegisterBtn, { marginTop: 10 }]}
                  onPress={() => {
                    resetAuthForm();
                    setAuthMode('login');
                  }}
                >
                  <Text style={styles.authRegisterBtnText}>Đăng nhập</Text>
                </TouchableOpacity>
                {savedAccounts.length > 0 && (
                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => {
                      setShowPassword(false);
                      setAuthMode('accounts');
                    }}
                  >
                    <Text style={styles.linkText}>
                      Tài khoản đã đăng nhập ({savedAccounts.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.bigCloseBtn}
              onPress={() => setAuthVisible(false)}
            >
              <Text style={styles.bigCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL THÊM / SỬA SẢN PHẨM — CHỈ DÀNH CHO ADMIN */}
      <Modal
        visible={productModalVisible && isAdminUser}
        animationType="slide"
        transparent
      >
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingProduct ? 'Sửa Sản Phẩm Bánh' : 'Thêm Bánh Mới'}
              </Text>
              <TouchableOpacity
                onPress={() => setProductModalVisible(false)}
                style={styles.topIconBtn}
              >
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 540 }}>
              <TextInput
                style={styles.input}
                placeholder="Tên bánh"
                placeholderTextColor="#A88977"
                value={prodName}
                onChangeText={setProdName}
              />
              <TextInput
                style={styles.input}
                placeholder="Giá gốc (VNĐ)"
                placeholderTextColor="#A88977"
                value={prodPrice}
                onChangeText={setProdPrice}
                keyboardType="numeric"
              />
              {Number(prodPrice) > 0 && (
                <Text style={styles.pricePreviewHint}>
                  Giá sau giảm 5% từ giá gốc:{' '}
                  <Text style={{ fontWeight: '800', color: '#1F6E43' }}>
                    {getDiscountedUnitPrice(prodPrice).toLocaleString()} VNĐ
                  </Text>
                </Text>
              )}

              <Text style={styles.subLabel}>Hình ảnh bánh</Text>
              <View style={styles.photoActionRow}>
                <TouchableOpacity
                  style={styles.photoPickerBtn}
                  onPress={handlePickFromLibrary}
                >
                  <Ionicons name="images-outline" size={18} color="#C2411A" />
                  <Text style={styles.photoPickerText}>Thư viện ảnh</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cameraPickerBtn}
                  onPress={handleTakePhoto}
                >
                  <Ionicons name="camera-outline" size={18} color="#1F6E43" />
                  <Text style={styles.cameraPickerText}>Chụp ảnh</Text>
                </TouchableOpacity>
              </View>

              {prodImage ? (
                <View style={styles.previewBox}>
                  <Image
                    source={{ uri: resolveImageUri(prodImage) }}
                    style={styles.previewImg}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={() => setProdImage('')}
                  >
                    <Ionicons name="trash-outline" size={15} color="#DC2626" />
                    <Text style={styles.removePhotoText}>Xóa ảnh đã chọn</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons name="image-outline" size={26} color="#A88977" />
                  <Text style={styles.photoPlaceholderText}>
                    Chưa có ảnh bánh. Hãy chọn từ thư viện hoặc chụp ảnh mới.
                  </Text>
                </View>
              )}

              <Text style={styles.subLabel}>Chọn nhanh loại bánh:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 10 }}
                contentContainerStyle={{ gap: 6 }}
              >
                {PRODUCT_CATEGORY_OPTIONS.map((cat) => {
                  const isSelected = prodCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.filterChip, isSelected && styles.filterChipActive]}
                      onPress={() => setProdCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          isSelected && styles.filterChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TextInput
                style={styles.input}
                placeholder="Loại bánh"
                placeholderTextColor="#A88977"
                value={prodCategory}
                onChangeText={setProdCategory}
              />
              <TextInput
                style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
                placeholder="Mô tả hương vị bánh..."
                placeholderTextColor="#A88977"
                value={prodDesc}
                onChangeText={setProdDesc}
                multiline
              />
            </ScrollView>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.closeFooterBtn}
                onPress={() => setProductModalVisible(false)}
              >
                <Text style={styles.closeFooterText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveGreenBtn} onPress={handleSaveProduct}>
                <Text style={styles.primaryBtnText}>Lưu Lên MongoDB</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL GIỎ HÀNG + ĐỊA CHỈ GIAO HÀNG + HÌNH THỨC THANH TOÁN + QR NGÂN HÀNG + ĐẶT MUA NGAY + ĐÓNG */}
      <Modal visible={cartVisible} animationType="slide" transparent>
        <View style={styles.bottomOverlay}>
          <View style={styles.cartBox}>
            <View style={styles.cartHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Giỏ Hàng Của Bạn</Text>
              <TouchableOpacity onPress={() => setCartVisible(false)} style={styles.topIconBtn}>
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 470 }} showsVerticalScrollIndicator={false}>
              <FlatList
                data={cart}
                keyExtractor={(item) => item._id}
                scrollEnabled={false}
                ListEmptyComponent={
                  <Text style={styles.emptySmall}>Chưa có chiếc bánh nào trong giỏ.</Text>
                }
                renderItem={({ item }) => {
                  const unitOriginal = Number(item.price || 0);
                  const unitDiscounted =
                    item.discountedPrice ?? getDiscountedUnitPrice(unitOriginal);
                  const isBogo = item.buyOneGetOne ?? isBuyOneGetOneCake(item);
                  const lineTotal = unitDiscounted * item.quantity;

                  return (
                    <View style={styles.cartItem}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.accName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <View style={styles.priceRow}>
                          <Text style={styles.cardPrice}>
                            {unitDiscounted.toLocaleString()} đ
                          </Text>
                          <Text style={styles.originalPriceStrike}>
                            {unitOriginal.toLocaleString()} đ
                          </Text>
                          <Text style={styles.lineTotalSmall}>
                            · Tổng: {lineTotal.toLocaleString()} đ
                          </Text>
                        </View>
                        {isBogo && (
                          <Text style={styles.cartBogoNote}>
                            Mua 1 Tặng 1: Tặng thêm +{item.quantity} chiếc miễn phí (0đ)
                          </Text>
                        )}
                      </View>
                      <View style={styles.qtyBox}>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() => handleUpdateQty(item._id, -1)}
                        >
                          <Text style={styles.qtyText}>-</Text>
                        </TouchableOpacity>
                        <Text style={styles.qtyNum}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() => handleUpdateQty(item._id, 1)}
                        >
                          <Text style={styles.qtyText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                }}
              />

              {/* MỤC LỰA CHỌN / THÊM NƠI GIAO HÀNG NGAY TRONG GIỎ */}
              <View style={styles.cartAddressSection}>
                <View style={styles.cartAddressHeaderRow}>
                  <Text style={styles.subLabel}>Nơi giao hàng</Text>
                  <TouchableOpacity onPress={openAddressPickerModal}>
                    <Text style={styles.cartAddressChangeLink}>
                      {activeDeliveryAddress ? 'Chọn / Đổi địa chỉ' : '+ Thêm địa chỉ'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {activeDeliveryAddress ? (
                  <TouchableOpacity
                    style={styles.cartAddressPreviewCard}
                    onPress={openAddressPickerModal}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="location-outline" size={18} color="#C2411A" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cartAddressNameLine}>
                        {activeDeliveryAddress.recipientName} ·{' '}
                        {maskPhoneNumber(activeDeliveryAddress.phone)}
                      </Text>
                      <Text style={styles.cartAddressDetailLine}>
                        {activeDeliveryAddress.fullAddress}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#7A5C4B" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.cartAddAddrPromptBtn}
                    onPress={openAddAddressModal}
                  >
                    <Ionicons name="add-circle-outline" size={18} color="#C2411A" />
                    <Text style={styles.cartAddAddrPromptText}>
                      Thêm họ tên, số điện thoại và địa chỉ giao hàng
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* CHỌN HÌNH THỨC THANH TOÁN */}
              <View style={styles.paymentSection}>
                <Text style={styles.subLabel}>Hình thức thanh toán</Text>
                <View style={styles.paymentRow}>
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <TouchableOpacity
                        key={pm.id}
                        style={[styles.paymentOption, active && styles.paymentOptionActive]}
                        onPress={() => setPaymentMethod(pm.id)}
                      >
                        <Ionicons
                          name={pm.icon}
                          size={20}
                          color={active ? '#fff' : '#C2411A'}
                        />
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.paymentOptionTitle,
                              active && styles.paymentOptionTextActive,
                            ]}
                          >
                            {pm.label}
                          </Text>
                          <Text
                            style={[
                              styles.paymentOptionSub,
                              active && styles.paymentOptionSubActive,
                            ]}
                            numberOfLines={1}
                          >
                            {pm.subtitle}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {paymentMethod === 'transfer' && (
                  <View style={styles.transferInfoBox}>
                    <Text style={styles.transferInfoTitle}>
                      Quét mã QR {BANK_CONFIG.bankDisplayName} để chuyển khoản
                    </Text>
                    <View style={styles.qrCardFrame}>
                      <Image
                        source={qrImageSource}
                        style={styles.qrImage}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={styles.bankDetailCard}>
                      <Text style={styles.transferInfoLine}>
                        • Chủ tài khoản:{' '}
                        <Text style={styles.boldValue}>{BANK_CONFIG.accountName}</Text>
                      </Text>
                      <Text style={styles.transferInfoLine}>
                        • Tài khoản:{' '}
                        <Text style={styles.boldValue}>{BANK_CONFIG.accountNo}</Text>
                      </Text>
                      <Text style={styles.transferInfoLine}>
                        • Ngân hàng: {BANK_CONFIG.branchName}
                      </Text>
                      <Text style={styles.transferInfoLine}>
                        • Số tiền cần chuyển:{' '}
                        <Text style={styles.highlightAmount}>
                          {totalAmount.toLocaleString()} đ
                        </Text>
                      </Text>
                      <Text style={styles.transferInfoLine}>
                        • Nội dung gợi ý:{' '}
                        <Text style={styles.boldValue}>{transferRef}</Text>
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </ScrollView>

            <View style={styles.summaryBreakdownBox}>
              <View style={styles.summarySubRow}>
                <Text style={styles.summarySubLabel}>Giá gốc tất cả bánh:</Text>
                <Text style={styles.summarySubValue}>
                  {originalCartTotal.toLocaleString()} đ
                </Text>
              </View>
              <View style={styles.summarySubRow}>
                <Text style={styles.summaryDiscountLabel}>Giảm 5% từ giá gốc:</Text>
                <Text style={styles.summaryDiscountValue}>
                  -{fivePercentSavedAmount.toLocaleString()} đ
                </Text>
              </View>
              {totalFreeBonusItems > 0 && (
                <View style={styles.summarySubRow}>
                  <Text style={styles.summaryBonusLabel}>
                    Quà tặng Mua 1 Tặng 1 (Tart Trứng & Su Kem):
                  </Text>
                  <Text style={styles.summaryBonusValue}>
                    +{totalFreeBonusItems} bánh (0 đ)
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Tổng thanh toán</Text>
              <Text style={styles.totalValue}>{totalAmount.toLocaleString()} đ</Text>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.closeFooterBtn}
                onPress={() => setCartVisible(false)}
              >
                <Text style={styles.closeFooterText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.buyBtn} onPress={handleStartCheckout}>
                <Text style={styles.buyText}>
                  {paymentMethod === 'transfer' ? 'Đã chuyển & Mua' : 'Đặt mua ngay'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL CHI TIẾT BÁNH + GỢI Ý SẢN PHẨM CÙNG LOẠI & KHÁC + ĐÁNH GIÁ SAO & BÌNH LUẬN */}
      <Modal visible={!!selectedProduct} animationType="slide">
        {selectedProduct && (
          <View style={styles.container}>
            <View style={styles.detailTopBar}>
              <Text style={styles.detailTopTitle}>Chi Tiết Sản Phẩm</Text>
              <TouchableOpacity onPress={() => setSelectedProduct(null)} style={styles.topIconBtn}>
                <Ionicons name="close" size={24} color="#3A2316" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              <Image
                source={{ uri: resolveImageUri(selectedProduct.image) }}
                style={styles.detailImg}
                resizeMode="cover"
              />

              <View style={styles.sectionBox}>
                <View style={styles.detailBadgeRow}>
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryText}>{selectedProduct.category}</Text>
                  </View>
                  <View style={styles.detailDiscountPill}>
                    <Text style={styles.detailDiscountPillText}>Giảm 5% từ giá gốc</Text>
                  </View>
                  {selectedIsBogo && (
                    <View style={styles.bogoTagBadge}>
                      <Ionicons name="gift-outline" size={12} color="#1F6E43" />
                      <Text style={styles.bogoTagText}>Mua 1 Tặng 1</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.detailName}>{selectedProduct.name}</Text>

                <View style={styles.priceRow}>
                  <Text style={styles.detailPrice}>
                    {selectedDiscountedPrice.toLocaleString()} VNĐ
                  </Text>
                  <Text style={styles.detailOriginalStrike}>
                    Giá gốc: {selectedOriginalPrice.toLocaleString()} VNĐ
                  </Text>
                </View>

                {selectedIsBogo && (
                  <Text style={styles.detailBogoHint}>
                    Ưu đãi đặc biệt: Mua 1 tặng thêm 1 bánh {selectedProduct.name} miễn phí.
                  </Text>
                )}

                <Text style={styles.avgRatingBanner}>
                  ★ Điểm đánh giá: {selectedStats.avg} / 5 ({selectedStats.count} lượt đánh giá)
                </Text>
                <Text style={styles.descText}>
                  {selectedProduct.description || 'Bánh tươi ngon làm mới mỗi ngày.'}
                </Text>
              </View>

              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>
                  Gợi ý bánh khác · Ưu tiên {selectedProduct.category}
                </Text>
                {otherProducts.length === 0 ? (
                  <Text style={styles.emptySmall}>Chưa có sản phẩm khác.</Text>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {otherProducts.map((item) => {
                      const isSameCategory = item.category === selectedProduct.category;
                      const itemDiscounted = getDiscountedUnitPrice(item.price);
                      const itemBogo = isBuyOneGetOneCake(item);
                      return (
                        <TouchableOpacity
                          key={item._id}
                          style={[
                            styles.otherCard,
                            isSameCategory && styles.sameCategoryCard,
                          ]}
                          onPress={() => openProductDetail(item)}
                        >
                          <Image
                            source={{ uri: resolveImageUri(item.image) }}
                            style={styles.otherImg}
                            resizeMode="cover"
                          />
                          <Text
                            style={[
                              styles.otherTag,
                              isSameCategory && styles.sameCategoryTag,
                            ]}
                          >
                            {isSameCategory ? 'Cùng loại · -5%' : `${item.category} · -5%`}
                          </Text>
                          <Text style={styles.otherName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text style={styles.otherPrice}>
                            {itemDiscounted.toLocaleString()}đ
                          </Text>
                          {itemBogo && (
                            <Text style={styles.otherBogoText}>Mua 1 Tặng 1</Text>
                          )}
                          <TouchableOpacity
                            style={styles.quickAddBtn}
                            onPress={() => handleAddToCart(item)}
                          >
                            <Text style={styles.quickAddText}>+ Giỏ hàng</Text>
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>

              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>
                  Đánh Giá & Bình Luận · ★ {selectedStats.avg}/5 ({selectedStats.count})
                </Text>

                <View style={styles.reviewBox}>
                  <Text style={styles.subLabel}>
                    {editingReviewId
                      ? 'Đang sửa bình luận của bạn:'
                      : 'Chọn số sao đánh giá:'}
                  </Text>
                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <TouchableOpacity key={s} onPress={() => setRating(s)}>
                        <Ionicons
                          name={s <= rating ? 'star' : 'star-outline'}
                          size={28}
                          color="#D97706"
                        />
                      </TouchableOpacity>
                    ))}
                    <Text style={styles.selectedStarLabel}>({rating} sao)</Text>
                  </View>

                  <TextInput
                    style={[styles.input, { height: 74, marginTop: 10, textAlignVertical: 'top' }]}
                    placeholder="Viết bình luận cảm nhận về chiếc bánh..."
                    placeholderTextColor="#A88977"
                    value={comment}
                    onChangeText={setComment}
                    multiline
                  />

                  <View style={styles.actionRow}>
                    {editingReviewId && (
                      <TouchableOpacity
                        style={styles.cancelEditBtn}
                        onPress={() => {
                          setEditingReviewId(null);
                          setComment('');
                          setRating(5);
                        }}
                      >
                        <Text style={styles.cancelEditText}>Hủy sửa</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.saveGreenBtn} onPress={handleSendReview}>
                      <Text style={styles.primaryBtnText}>
                        {editingReviewId ? 'Cập nhật bình luận' : 'Gửi đánh giá'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {(selectedProduct.reviews || []).map((rev) => {
                  const isOwner = canEditReview(currentUser, rev);
                  return (
                    <View
                      key={rev._id || `${rev.username}-${rev.comment}`}
                      style={styles.reviewItem}
                    >
                      <View style={styles.reviewTop}>
                        <Text style={styles.accName}>
                          {rev.username} {isOwner ? '(Bạn)' : ''}
                        </Text>
                        <Text style={styles.starText}>{'★'.repeat(rev.rating || 5)}</Text>
                      </View>
                      <Text style={styles.descText}>{rev.comment}</Text>
                      {isOwner && (
                        <TouchableOpacity
                          style={styles.editReviewLink}
                          onPress={() => startEditReview(rev)}
                        >
                          <Text style={styles.editReviewText}>Sửa bình luận</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.detailBottomBar}>
              <TouchableOpacity
                style={styles.closeFooterBtn}
                onPress={() => setSelectedProduct(null)}
              >
                <Text style={styles.closeFooterText}>Đóng</Text>
              </TouchableOpacity>
              <View style={styles.detailQtyBox}>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => handleDetailQtyChange(-1)}
                >
                  <Text style={styles.qtyText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.qtyNum}>
                  {selectedIsBogo && selectedQty > 0
                    ? `${selectedQty} (+${selectedQty})`
                    : selectedQty}
                </Text>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => handleDetailQtyChange(1)}
                >
                  <Text style={styles.qtyText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF4EE',
  },
  header: {
    backgroundColor: '#C2411A',
    paddingTop: 44,
    paddingBottom: 14,
    paddingHorizontal: 14,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 4,
    shadowColor: '#4A1909',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 232, 214, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  shopTitle: {
    color: '#FFFDF9',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  adminPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EDF8F1',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  adminPillText: {
    color: '#1F6E43',
    fontSize: 10.5,
    fontWeight: '800',
  },
  userStatus: {
    color: '#FFE8D6',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  headerActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  headerLoginBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  headerLogoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7F2309',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    gap: 5,
  },
  headerAddAccBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1F6E43',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    gap: 5,
  },
  headerOrdersBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D97706',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 11,
    gap: 5,
  },
  headerBtnText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 12,
  },
  cartBtn: {
    width: 42,
    height: 42,
    backgroundColor: '#FFFDF9',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    elevation: 2,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#D97706',
    borderRadius: 10,
    minWidth: 19,
    height: 19,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFDF9',
  },
  badgeText: {
    color: '#FFFDF9',
    fontSize: 11,
    fontWeight: '800',
  },
  promoBanner: {
    backgroundColor: '#FFFDF9',
    marginHorizontal: 14,
    marginTop: 12,
    padding: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E8D5C6',
  },
  promoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  promoChipDiscount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF1E6',
    borderWidth: 1,
    borderColor: '#F2C6A7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  promoChipDiscountText: {
    color: '#C2411A',
    fontSize: 11.5,
    fontWeight: '800',
  },
  promoChipBogo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF8F1',
    borderWidth: 1,
    borderColor: '#B7DFC7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  promoChipBogoText: {
    color: '#1F6E43',
    fontSize: 11.5,
    fontWeight: '800',
  },
  promoSubText: {
    fontSize: 11.5,
    color: '#6B5142',
    marginTop: 6,
    lineHeight: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E8D5C6',
    gap: 8,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: '#2E190E',
  },
  addProductBtn: {
    flexDirection: 'row',
    backgroundColor: '#1F6E43',
    marginHorizontal: 14,
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    elevation: 2,
  },
  addProductText: {
    color: '#FFFDF9',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  filterContainer: {
    marginTop: 12,
    marginBottom: 4,
  },
  filterScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5D0C0',
  },
  filterChipActive: {
    backgroundColor: '#C2411A',
    borderColor: '#C2411A',
  },
  filterChipText: {
    color: '#6E381E',
    fontWeight: '600',
    fontSize: 13,
  },
  filterChipTextActive: {
    color: '#FFFDF9',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 24,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE0D4',
    padding: 24,
    marginTop: 16,
    alignItems: 'center',
    gap: 10,
  },
  emptyList: {
    textAlign: 'center',
    color: '#7E5E4B',
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EDE0D4',
    elevation: 3,
    shadowColor: '#3E1C0A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    flexDirection: 'row',
  },
  cardImgWrap: {
    width: 126,
    height: 166,
    backgroundColor: '#F5ECE3',
    alignSelf: 'center',
    marginLeft: 10,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImg: {
    width: '100%',
    height: '100%',
  },
  saleBadgeCorner: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#C2411A',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  saleBadgeText: {
    color: '#FFFDF9',
    fontSize: 11,
    fontWeight: '800',
  },
  cardBody: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  cardMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 5,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF1E6',
    borderWidth: 1,
    borderColor: '#F5D2B8',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  cardCategory: {
    fontSize: 11,
    color: '#C2411A',
    fontWeight: '700',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF6E7',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 8,
    gap: 3,
  },
  cardRatingText: {
    fontSize: 11.5,
    color: '#A16207',
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2E190E',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  cardPrice: {
    fontSize: 15,
    color: '#C2411A',
    fontWeight: '800',
  },
  originalPriceStrike: {
    fontSize: 12,
    color: '#9A7D6C',
    textDecorationLine: 'line-through',
  },
  bogoTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#EDF8F1',
    borderWidth: 1,
    borderColor: '#B7DFC7',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 7,
    marginTop: 5,
  },
  bogoTagText: {
    fontSize: 11,
    color: '#1F6E43',
    fontWeight: '800',
  },
  cardDesc: {
    fontSize: 12.5,
    color: '#6B5142',
    marginTop: 4,
    lineHeight: 17,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  addCartBtn: {
    flex: 1,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
    paddingVertical: 9.5,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCartText: {
    color: '#C2411A',
    fontWeight: '700',
    fontSize: 13.5,
  },
  buyBtn: {
    flex: 1.3,
    backgroundColor: '#C2411A',
    paddingVertical: 9.5,
    paddingHorizontal: 10,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  buyText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 13.5,
  },
  manageRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 7,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#2563EB',
    paddingVertical: 7,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#DC2626',
    paddingVertical: 7,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  manageBtnText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 12.5,
  },
  schoolFooter: {
    marginTop: 6,
    marginBottom: 8,
    backgroundColor: '#FFFDF9',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8D5C6',
  },
  membersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  memberCard: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    backgroundColor: '#FAF4EE',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#EDE0D4',
  },
  memberAvatarBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F3E5D8',
    borderWidth: 1.5,
    borderColor: '#EBC3A6',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  memberAvatarImg: {
    width: '100%',
    height: '100%',
  },
  memberName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2E190E',
    textAlign: 'center',
  },
  memberEditMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
  },
  memberEditMiniText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#C2411A',
  },
  footerAdminEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#C2411A',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  footerAdminEditText: {
    color: '#FFFDF9',
    fontSize: 13.5,
    fontWeight: '700',
  },
  memberPreviewCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#F5ECE3',
  },
  footerBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EDE0D4',
    gap: 10,
  },
  footerCopyrightText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '800',
    color: '#462D1E',
  },
  fbLetterBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#1877F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fbLetterText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(34, 16, 7, 0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  bottomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(34, 16, 7, 0.56)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#FFFDF9',
    borderRadius: 22,
    padding: 18,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: '#EDE0D4',
  },
  cartBox: {
    backgroundColor: '#FFFDF9',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 20,
    maxHeight: '90%',
  },
  cartAddressSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F2E6DC',
  },
  cartAddressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cartAddressChangeLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#E11D48',
  },
  cartAddressPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5D0C0',
    borderRadius: 12,
    padding: 10,
  },
  cartAddressNameLine: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#2E190E',
  },
  cartAddressDetailLine: {
    fontSize: 12,
    color: '#6B5142',
    marginTop: 2,
    lineHeight: 16,
  },
  cartAddAddrPromptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
    borderRadius: 12,
    padding: 11,
  },
  cartAddAddrPromptText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C2411A',
  },
  addressSheetBox: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 20,
    maxHeight: '90%',
  },
  addressSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#18181B',
  },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  addressCardSelected: {
    backgroundColor: '#FFF8FA',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  addressRecipient: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#18181B',
  },
  addressPhone: {
    fontSize: 13.5,
    color: '#52525B',
    marginTop: 3,
  },
  addressLineText: {
    fontSize: 13.5,
    color: '#3F3F46',
    marginTop: 3,
    lineHeight: 19,
  },
  defaultAddrTag: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E11D48',
    backgroundColor: '#FFF1F2',
  },
  defaultAddrTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E11D48',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterSelected: {
    borderColor: '#E11D48',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#E11D48',
  },
  addNewAddressBtn: {
    marginTop: 12,
    backgroundColor: '#E11D48',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addNewAddressBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  confirmOrderAddressBtn: {
    marginTop: 10,
    backgroundColor: '#1F6E43',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmOrderAddressBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  newAddrScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  newAddrTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 42,
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  newAddrBackBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  newAddrTopTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  newAddrScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
  },
  newAddrFieldLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  newAddrInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
  },
  newAddrInputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FFFFFF',
  },
  newAddrErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  newAddrErrorText: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '500',
  },
  newAddrPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    overflow: 'hidden',
  },
  newAddrCountryCode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  newAddrCountryText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#111827',
  },
  newAddrPhoneDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#D1D5DB',
  },
  newAddrPhoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
  },
  newAddrSelectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  newAddrSelectText: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
  },
  newAddrPlaceholderText: {
    color: '#9CA3AF',
  },
  areaSuggestionBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  areaSuggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  areaSuggestionText: {
    fontSize: 13.5,
    color: '#1F2937',
  },
  currentLocCard: {
    marginTop: 14,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  currentLocCaption: {
    fontSize: 12.5,
    color: '#6B7280',
    marginBottom: 8,
  },
  currentLocBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  currentLocPinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#22C55E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  currentLocTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111827',
  },
  currentLocSub: {
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 2,
  },
  useCurrentLocBtn: {
    marginTop: 12,
    backgroundColor: '#E5E7EB',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useCurrentLocBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  privacyConsentText: {
    marginTop: 18,
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  privacyConsentBold: {
    color: '#111827',
    fontWeight: '700',
  },
  newAddrBottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  newAddrSaveBtn: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newAddrSaveBtnDisabled: {
    backgroundColor: '#FBCFE8',
  },
  newAddrSaveBtnActive: {
    backgroundColor: '#E11D48',
  },
  newAddrSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  orderAddressText: {
    fontSize: 12.5,
    color: '#3F3F46',
    marginTop: 4,
    lineHeight: 17,
  },
  cartHandle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#DFC5B2',
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#2E190E',
  },
  topIconBtn: {
    padding: 6,
    backgroundColor: '#F5ECE3',
    borderRadius: 11,
  },
  subLabel: {
    fontSize: 13.5,
    color: '#462D1E',
    marginBottom: 7,
    fontWeight: '700',
  },
  pricePreviewHint: {
    fontSize: 12.5,
    color: '#573F31',
    marginBottom: 10,
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  photoPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
    paddingVertical: 11,
    borderRadius: 12,
  },
  photoPickerText: {
    color: '#C2411A',
    fontWeight: '700',
    fontSize: 13.5,
  },
  cameraPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EDF8F1',
    borderWidth: 1,
    borderColor: '#B7DFC7',
    paddingVertical: 11,
    borderRadius: 12,
  },
  cameraPickerText: {
    color: '#1F6E43',
    fontWeight: '700',
    fontSize: 13.5,
  },
  previewBox: {
    backgroundColor: '#FAF4EE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8D5C6',
    padding: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  previewImg: {
    width: '100%',
    height: 150,
    borderRadius: 11,
    backgroundColor: '#F5ECE3',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  removePhotoText: {
    color: '#DC2626',
    fontSize: 12.5,
    fontWeight: '700',
  },
  photoPlaceholder: {
    backgroundColor: '#FAF4EE',
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DFC5B2',
    padding: 14,
    marginBottom: 10,
    alignItems: 'center',
    gap: 5,
  },
  photoPlaceholderText: {
    color: '#7E5E4B',
    fontSize: 12.5,
    textAlign: 'center',
  },
  passwordHint: {
    fontSize: 12,
    color: '#C2411A',
    marginBottom: 10,
    lineHeight: 17,
  },
  emptySmall: {
    textAlign: 'center',
    color: '#8C6E5D',
    padding: 16,
  },
  orderCard: {
    backgroundColor: '#FAF4EE',
    borderWidth: 1,
    borderColor: '#E8D5C6',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  orderDiscountText: {
    fontSize: 12.5,
    color: '#C2411A',
    fontWeight: '700',
    marginTop: 3,
  },
  orderPaymentText: {
    fontSize: 13,
    color: '#1F6E43',
    fontWeight: '700',
    marginTop: 3,
  },
  orderDate: {
    fontSize: 12,
    color: '#8C6E5D',
    marginTop: 2,
    marginBottom: 6,
  },
  orderItemText: {
    fontSize: 13,
    color: '#3A2316',
    marginTop: 2,
  },
  accountItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E8D5C6',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  accountSelectArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    gap: 10,
  },
  accountAvatarBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF1E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickLoginHint: {
    fontSize: 11,
    color: '#1F6E43',
    fontWeight: '700',
    marginTop: 2,
  },
  removeSavedAccBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  activeAccount: {
    borderColor: '#1F6E43',
    backgroundColor: '#EDF8F1',
  },
  accName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2E190E',
  },
  accUser: {
    fontSize: 12.5,
    color: '#765848',
    marginTop: 1,
  },
  authStack: {
    gap: 11,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E4CEBE',
    borderRadius: 13,
    padding: 12,
    marginBottom: 10,
    fontSize: 14.5,
    color: '#2E190E',
    backgroundColor: '#FFFFFF',
  },
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E4CEBE',
    borderRadius: 13,
    paddingRight: 10,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  passwordInput: {
    flex: 1,
    padding: 12,
    fontSize: 14.5,
    color: '#2E190E',
  },
  eyeBtn: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authActionBtn: {
    backgroundColor: '#C2411A',
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authActionBtnText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 15,
  },
  authAddAccountBtn: {
    backgroundColor: '#1F6E43',
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authAddAccountBtnText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 15,
  },
  authRegisterBtn: {
    backgroundColor: '#FFF4EB',
    borderWidth: 1.5,
    borderColor: '#C2411A',
    paddingVertical: 12,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authRegisterBtnText: {
    color: '#C2411A',
    fontWeight: '700',
    fontSize: 14.5,
  },
  linkBtn: {
    marginTop: 12,
    alignItems: 'center',
  },
  linkText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 14,
  },
  bigCloseBtn: {
    marginTop: 12,
    backgroundColor: '#F2E6DC',
    paddingVertical: 12,
    borderRadius: 13,
    alignItems: 'center',
  },
  bigCloseText: {
    color: '#462D1E',
    fontWeight: '700',
    fontSize: 14.5,
  },
  closeFooterBtn: {
    flex: 1,
    backgroundColor: '#F2E6DC',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeFooterText: {
    color: '#462D1E',
    fontWeight: '700',
    fontSize: 14,
  },
  saveGreenBtn: {
    flex: 2,
    backgroundColor: '#1F6E43',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFDF9',
    fontWeight: '700',
    fontSize: 14.5,
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F2E6DC',
  },
  lineTotalSmall: {
    fontSize: 12.5,
    color: '#573F31',
    fontWeight: '700',
  },
  cartBogoNote: {
    fontSize: 12,
    color: '#1F6E43',
    fontWeight: '700',
    marginTop: 3,
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailQtyBox: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FAF4EE',
    borderWidth: 1,
    borderColor: '#E5D0C0',
    borderRadius: 12,
    paddingVertical: 6,
  },
  qtyBtn: {
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
    width: 32,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#C2411A',
  },
  qtyNum: {
    fontSize: 15,
    fontWeight: '800',
    color: '#2E190E',
    minWidth: 20,
    textAlign: 'center',
  },
  paymentSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F2E6DC',
  },
  paymentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#E5D0C0',
    backgroundColor: '#FFFFFF',
  },
  paymentOptionActive: {
    backgroundColor: '#C2411A',
    borderColor: '#C2411A',
  },
  paymentOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2E190E',
  },
  paymentOptionSub: {
    fontSize: 11,
    color: '#7A5C4B',
    marginTop: 1,
  },
  paymentOptionTextActive: {
    color: '#FFFDF9',
  },
  paymentOptionSubActive: {
    color: '#FFE8D6',
  },
  transferInfoBox: {
    marginTop: 12,
    backgroundColor: '#FAF4EE',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8D5C6',
  },
  transferInfoTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#9E3111',
    marginBottom: 8,
    textAlign: 'center',
  },
  qrCardFrame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#E8D5C6',
    marginBottom: 10,
    elevation: 2,
  },
  qrImage: {
    width: 210,
    height: 305,
    borderRadius: 11,
  },
  bankDetailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDE0D4',
  },
  transferInfoLine: {
    fontSize: 12.5,
    color: '#3A2316',
    marginTop: 2.5,
    lineHeight: 18,
  },
  boldValue: {
    fontWeight: '700',
    color: '#2E190E',
  },
  highlightAmount: {
    fontWeight: '800',
    color: '#C2411A',
  },
  summaryBreakdownBox: {
    marginTop: 10,
    backgroundColor: '#FAF4EE',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDE0D4',
    gap: 4,
  },
  summarySubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summarySubLabel: {
    fontSize: 12.5,
    color: '#6B5142',
  },
  summarySubValue: {
    fontSize: 12.5,
    color: '#6B5142',
    textDecorationLine: 'line-through',
  },
  summaryDiscountLabel: {
    fontSize: 12.5,
    color: '#C2411A',
    fontWeight: '700',
  },
  summaryDiscountValue: {
    fontSize: 12.5,
    color: '#C2411A',
    fontWeight: '800',
  },
  summaryBonusLabel: {
    fontSize: 12.5,
    color: '#1F6E43',
    fontWeight: '700',
  },
  summaryBonusValue: {
    fontSize: 12.5,
    color: '#1F6E43',
    fontWeight: '800',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5D0C0',
  },
  totalLabel: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#462D1E',
  },
  totalValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#C2411A',
  },
  detailTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 44,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EDE0D4',
  },
  detailTopTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2E190E',
  },
  detailImg: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#F5ECE3',
  },
  sectionBox: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    marginTop: 12,
    marginHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE0D4',
  },
  detailBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  detailDiscountPill: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  detailDiscountPillText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 11.5,
  },
  categoryText: {
    color: '#C2411A',
    fontWeight: '700',
    fontSize: 12,
  },
  detailName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2E190E',
    marginTop: 6,
  },
  detailPrice: {
    fontSize: 19,
    fontWeight: '800',
    color: '#C2411A',
  },
  detailOriginalStrike: {
    fontSize: 14,
    color: '#8C6E5D',
    textDecorationLine: 'line-through',
  },
  detailBogoHint: {
    fontSize: 13,
    color: '#1F6E43',
    fontWeight: '700',
    marginTop: 6,
  },
  avgRatingBanner: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#A16207',
    marginTop: 6,
  },
  descText: {
    fontSize: 14.5,
    color: '#573F31',
    marginTop: 8,
    lineHeight: 21,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#2E190E',
    marginBottom: 10,
  },
  otherCard: {
    width: 156,
    backgroundColor: '#FAF4EE',
    borderRadius: 15,
    padding: 9,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E8D5C6',
  },
  sameCategoryCard: {
    borderColor: '#C2411A',
    borderWidth: 1.5,
    backgroundColor: '#FFF4EB',
  },
  otherImg: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    backgroundColor: '#F5ECE3',
  },
  otherTag: {
    fontSize: 11,
    color: '#7A5C4B',
    fontWeight: '700',
    marginTop: 6,
  },
  sameCategoryTag: {
    color: '#C2411A',
  },
  otherName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E190E',
    marginTop: 2,
  },
  otherPrice: {
    fontSize: 13,
    color: '#C2411A',
    fontWeight: '800',
    marginTop: 2,
  },
  otherBogoText: {
    fontSize: 11,
    color: '#1F6E43',
    fontWeight: '800',
    marginTop: 2,
  },
  quickAddBtn: {
    marginTop: 7,
    backgroundColor: '#FFF3E8',
    borderWidth: 1,
    borderColor: '#EBC3A6',
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickAddText: {
    color: '#C2411A',
    fontWeight: '700',
    fontSize: 12,
  },
  reviewBox: {
    backgroundColor: '#FAF4EE',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE0D4',
    marginBottom: 12,
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedStarLabel: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '700',
    color: '#A16207',
  },
  cancelEditBtn: {
    flex: 1,
    backgroundColor: '#F2E6DC',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditText: {
    color: '#462D1E',
    fontWeight: '700',
    fontSize: 14,
  },
  reviewItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#F2E6DC',
    paddingVertical: 10,
  },
  reviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  starText: {
    color: '#D97706',
    fontSize: 15,
  },
  editReviewLink: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  editReviewText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 13,
  },
  detailBottomBar: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EDE0D4',
  },
});
