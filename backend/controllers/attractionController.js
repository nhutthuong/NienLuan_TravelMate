const attractionModel = require('../models/attractionModel');
const hotelModel = require('../models/hotelModel');
const nearbyService = require('../services/nearbyService');

const getAttractions = async (req, res) => {
  try {
    const { maDiaDiem, maLoaiHinh, search } = req.query;
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    const attractions = await attractionModel.getAllAttractions(
      {
        maDiaDiem: maDiaDiem || '',
        maLoaiHinh: maLoaiHinh || '',
        search: search || '',
      },
      currentUserId
    );

    return res.status(200).json(attractions);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

const getAttractionDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    const attraction = await attractionModel.getById(id, currentUserId);
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    return res.status(200).json(attraction);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

const getAttractionNearby = async (req, res) => {
  try {
    const { id } = req.params;
    const radiusMeters = req.query.radius ? parseInt(req.query.radius, 10) : null;

    const attraction = await attractionModel.getById(id);
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    const [sameLocAttractions, sameLocHotels] = await Promise.all([
      attractionModel.getAllAttractions({ maDiaDiem: attraction.maDiaDiem }),
      hotelModel.getAllHotels({ maDiaDiem: attraction.maDiaDiem }),
    ]);

    const internal = nearbyService.buildInternalNearby({
      currentType: 'attraction',
      currentId: attraction.maDiemTQ,
      lat: attraction.viDo,
      lng: attraction.kinhDo,
      attractions: sameLocAttractions,
      hotels: sameLocHotels,
      radiusMeters: radiusMeters ? Math.min(Math.max(radiusMeters, 500), 50000) : null,
      limit: 20,
    });

    return res.status(200).json({
      center: {
        id: attraction.maDiemTQ,
        type: 'attraction',
        ten: attraction.ten,
        viDo: attraction.viDo,
        kinhDo: attraction.kinhDo,
      },
      internal,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

const addReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    const attraction = await attractionModel.getById(id);
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    const review = await attractionModel.addReview(
      currentUserId,
      id,
      ratingVal,
      binhLuan ? binhLuan.trim() : ''
    );

    return res.status(200).json({
      message: 'Gui danh gia thanh cong',
      data: review,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

const updateReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    if (!binhLuan || !binhLuan.trim()) {
      return res.status(400).json({ message: 'Noi dung binh luan khong duoc de trong' });
    }

    const review = await attractionModel.updateUserReview(
      currentUserId,
      id,
      ratingVal,
      binhLuan.trim(),
      reviewId || null
    );

    if (!review) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de cap nhat hoac ban khong co quyen' });
    }

    return res.status(200).json({
      message: 'Cap nhat danh gia thanh cong',
      data: review,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

const deleteReview = async (req, res) => {
  try {
    const { id, reviewId } = req.params;
    const currentUserId = req.user.maNguoiDung;

    const deleted = await attractionModel.deleteUserReview(
      currentUserId,
      id,
      reviewId || null
    );

    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de xoa hoac ban khong co quyen' });
    }

    return res.status(200).json({
      message: 'Xoa danh gia thanh cong',
      data: deleted,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

module.exports = {
  getAttractions,
  getAttractionDetail,
  getAttractionNearby,
  addReview,
  updateReview,
  deleteReview,
};

