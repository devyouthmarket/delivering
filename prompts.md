**quản lý lịch làm việc trong tuần của nhân viên thu ngân và shipper cho 2 chi nhánh siêu thị**

*Tạo database mới tên workday chứ không lưu  chung delivery database chỉ dùng chung mongodb*

- tạo 1 trang mới /admin-workday -> dành cho quản trị viên nên cần đăng nhập dùng chung API login của `/home/giangdev/Projects/delivering/src/app/api/price-bulk`, cho nên move `src/app/api/price-bulk/login` sang `src/app/api/common/login` nhưng cần thêm type cho body login cũng như token để phân biệt là đăng nhập cho page nào

- tạo 1 trang mới /workday không cần đăng nhập dành cho nhân viên xem lịch

# trang /admin-workday
có thể thêm sửa xóa nhân viên
- nhân viên có 2 loại: thu ngân và nhân viên giao hàng
- có 2 chi nhánh siêu thị cần quản trị viên xếp lịch làm việc trong tuần 
- có thể tạo, sửa,  nhiều loại ca giờ làm việc: start time và end time, tên ca làm 

# trang /workday
- thiết kế lịch tuần mới làm việc cho toàn bộ nhận viên của 2 chi nhánh sao cho dễ nhìn nhất, dễ sử dụng nhất
