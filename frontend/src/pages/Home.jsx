import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { UploadCloud, Search } from "lucide-react";
import api from "../services/api";
import Footer from "../components/Footer";
import { ORIGINAL_DESTINATIONS } from "../components/home/homeConstants";
import AiPredictTab from "../components/home/AiPredictTab";
import PreferencesTab from "../components/home/PreferencesTab";
import DestinationsSection from "../components/home/DestinationsSection";
import HomeCtaBanner from "../components/home/HomeCtaBanner";

// Trang chủ TravelMate: cung cấp công cụ nhận diện địa danh bằng AI (ResNet50),
// tìm kiếm theo sở thích cá nhân và hiển thị 10 địa danh tiêu biểu của Việt Nam.
const Home = () => {
  const navigate = useNavigate();

  // Trạng thái tab đang mở trong khung tương tác: 'ai' (nhận diện ảnh) hoặc 'preferences' (tìm theo sở thích)
  const [activeTab, setActiveTab] = useState("ai");

  // Các state quản lý tệp ảnh, đường dẫn xem trước, tiến trình phân tích và kết quả nhận diện AI
  const [selectedImage, setSelectedImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [aiError, setAiError] = useState("");

  // Các state quản lý danh mục loại hình, danh mục đã chọn và từ khóa tìm kiếm ở Tab 2
  const [categories, setCategories] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState("");

  // Danh sách 10 địa danh tiêu biểu khởi tạo từ hằng số và được đồng bộ dữ liệu mới nhất từ cơ sở dữ liệu
  const [featuredDestinations, setFeaturedDestinations] = useState(ORIGINAL_DESTINATIONS);

  // Bật/tắt một danh mục sở thích trong danh sách lọc
  const handleToggleCategory = (catId) => {
    setSelectedCategories((prev) =>
      prev.includes(catId)
        ? prev.filter((id) => id !== catId)
        : [...prev, catId]
    );
  };

  // Gán trực tiếp một tập danh mục sở thích (ví dụ khi chọn nhanh theo nhóm gợi ý)
  const handleSelectCategories = (catIds) => {
    setSelectedCategories(catIds);
  };

  // Xóa toàn bộ các danh mục sở thích đang chọn
  const handleClearCategories = () => {
    setSelectedCategories([]);
  };

  // Tải danh sách danh mục cho Tab 2 và đồng bộ thông tin 10 địa danh tiêu biểu từ cơ sở dữ liệu
  useEffect(() => {
    let isMounted = true;

    // Gọi API lấy danh sách loại hình du lịch
    api.locations
      .getCategories()
      .then((res) => {
        if (isMounted && Array.isArray(res) && res.length > 0) {
          setCategories(res);
        }
      })
      .catch(() => {});

    // Gọi API lấy thông tin và hình ảnh mới nhất từ CSDL rồi gộp vào danh sách 10 địa danh gốc
    api.locations
      .getAll()
      .then((res) => {
        if (!isMounted || !Array.isArray(res) || res.length === 0) return;

        const merged = ORIGINAL_DESTINATIONS.map((orig) => {
          const dbLoc = res.find(
            (d) => String(d.maDiaDiem || d.id).toUpperCase() === String(orig.id).toUpperCase()
          );
          if (!dbLoc) return orig;

          return {
            ...orig,
            id: dbLoc.maDiaDiem || orig.id,
            name: orig.name || dbLoc.ten,
            location: dbLoc.tinhThanh || orig.location,
            category: orig.category || dbLoc.danhHieu || (Array.isArray(dbLoc.loaiHinh) ? dbLoc.loaiHinh[0] : ''),
            image: dbLoc.anhUrl || dbLoc.anh_url || orig.image,
          };
        });

        setFeaturedDestinations(merged);
      })
      .catch((err) => {
        console.warn("Could not fetch locations from DB for Home:", err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Kiểm tra định dạng và dung lượng tệp ảnh khi người dùng chọn file hoặc kéo thả vào khung tải lên
  const handleFileSelect = (file) => {
    if (!file) return;
    setAiError("");
    setPredictionResult(null);

    // Chỉ chấp nhận các định dạng tệp hình ảnh hợp lệ
    if (!file.type.startsWith("image/")) {
      setAiError("Vui lòng chọn tệp tin hình ảnh hợp lệ (JPG, PNG, WEBP)");
      return;
    }

    // Giới hạn dung lượng tối đa 5MB để đảm bảo tốc độ tải và xử lý AI
    if (file.size > 5 * 1024 * 1024) {
      setAiError("Dung lượng ảnh vượt quá giới hạn cho phép (Tối đa 5MB)");
      return;
    }

    // Lưu tệp đã chọn và tạo URL tạm thời trên trình duyệt để hiển thị ảnh xem trước
    setSelectedImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // Xử lý sự kiện thay đổi từ thẻ input chọn tệp ảnh
  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  // Gửi ảnh lên dịch vụ AI ResNet50 để nhận diện địa danh và lưu kết quả trả về
  const handleAnalyzeImage = async () => {
    if (!selectedImage) return;

    setIsAnalyzing(true);
    setAiError("");

    try {
      const result = await api.ai.predict(selectedImage);
      setPredictionResult(result);
    } catch (err) {
      setAiError(
        err.message ||
          "Không thể thực hiện nhận diện ảnh. Vui lòng kiểm tra lại dịch vụ AI."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Hủy ảnh đã chọn và đặt lại toàn bộ trạng thái nhận diện về ban đầu
  const handleResetImage = () => {
    setSelectedImage(null);
    setPreviewUrl(null);
    setPredictionResult(null);
    setAiError("");
  };

  // Đóng gói danh mục sở thích cùng từ khóa thành query string rồi chuyển sang trang Khám phá
  const handleSearchByPreference = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCategories.length > 0) {
      params.append("category", selectedCategories.join(","));
    }
    if (searchKeyword.trim()) {
      params.append("search", searchKeyword.trim());
    }
    navigate(`/explore?${params.toString()}`);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50">
      {/* Khu vực Hero mở đầu với ảnh nền toàn màn hình và khung tương tác chính */}
      <section className="relative min-h-screen flex justify-center items-center pt-24 pb-8 px-6 bg-[url('/src/assets/hero_bg.jpg')] bg-cover bg-center bg-fixed">
        {/* Lớp phủ gradient tối phía trên giúp tăng độ tương phản cho chữ tiêu đề */}
        <div className="absolute top-0 left-0 w-full h-3/5 bg-gradient-to-b from-black/70 to-transparent z-0" />

        <div className="relative z-10 text-center w-full max-w-6xl mx-auto">
          {/* Tiêu đề chính và mô tả ngắn của ứng dụng */}
          <h1 className="font-sans text-5xl md:text-6xl font-extrabold text-white mb-2 leading-tight drop-shadow-md">
            Khám phá Việt Nam theo cách của bạn
          </h1>
          <p className="font-sans text-lg md:text-xl text-white drop-shadow-md mb-12">
            Nhận diện tức thì địa danh qua hình ảnh và khám phá trải nghiệm du
            lịch cá nhân hóa.
          </p>

          {/* Khung tương tác chính gồm 2 chế độ: Nhận diện AI và Khám phá theo sở thích */}
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden text-left mx-auto max-w-4xl">
            {/* Thanh chuyển đổi giữa hai tab (hỗ trợ cả click chuột và nhấn phím Enter) */}
            <div className="flex bg-slate-100 border-b border-slate-200">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setActiveTab("ai")}
                onKeyDown={(e) => e.key === "Enter" && setActiveTab("ai")}
                className={`flex-1 p-5 flex items-center justify-center gap-2 font-semibold cursor-pointer transition-colors ${
                  activeTab === "ai"
                    ? "bg-white text-primary border-b-2 border-primary"
                    : "text-slate-500 hover:bg-white"
                }`}
              >
                <UploadCloud size={20} />
                <span>Nhận diện AI (ResNet50)</span>
              </div>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setActiveTab("preferences")}
                onKeyDown={(e) => e.key === "Enter" && setActiveTab("preferences")}
                className={`flex-1 p-5 flex items-center justify-center gap-2 font-semibold cursor-pointer transition-colors ${
                  activeTab === "preferences"
                    ? "bg-white text-primary border-b-2 border-primary"
                    : "text-slate-500 hover:bg-white"
                }`}
              >
                <Search size={20} />
                <span>Khám phá theo sở thích</span>
              </div>
            </div>

            {/* Nội dung Tab 1: Tải ảnh lên và nhận diện địa danh bằng mô hình AI */}
            {activeTab === "ai" && (
              <AiPredictTab
                previewUrl={previewUrl}
                isAnalyzing={isAnalyzing}
                predictionResult={predictionResult}
                aiError={aiError}
                onFileSelect={handleFileSelect}
                onImageChange={handleImageChange}
                onAnalyzeImage={handleAnalyzeImage}
                onResetImage={handleResetImage}
                onClearError={() => setAiError("")}
              />
            )}

            {/* Nội dung Tab 2: Lọc và tìm kiếm địa điểm theo sở thích, từ khóa */}
            {activeTab === "preferences" && (
              <PreferencesTab
                searchKeyword={searchKeyword}
                onSearchKeywordChange={setSearchKeyword}
                categories={categories}
                selectedCategories={selectedCategories}
                onToggleCategory={handleToggleCategory}
                onSelectCategories={handleSelectCategories}
                onClearCategories={handleClearCategories}
                onSubmit={handleSearchByPreference}
              />
            )}
          </div>
        </div>
      </section>

      {/* Khu vực giới thiệu 10 địa danh tiêu biểu của Việt Nam */}
      <DestinationsSection destinations={featuredDestinations} />

      {/* Banner kêu gọi hành động khám phá thêm hoặc tạo tài khoản */}
      <HomeCtaBanner />

      {/* Chân trang */}
      <Footer />
    </div>
  );
};

export default Home;
