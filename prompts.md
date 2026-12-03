Tôi có 1 file excel gồm 3 cột `SKU`, `BARCODE` và `PRICE`

tôi cần làm tool từng record sản phẩm sẽ gọi API để lấy `productNo` theo `barcode` và sau đó cập nhật giá `price` cho sản phẩm đó

# 1 - get `productNo` by barcode  => ví dụ: barcode = 7777792510067
https://store.youthmarketvn.com/store/product?endDate&isManageStock&isOrderable&isShow&limit=1&managementSource=&page=1&productCategoryNo&regDate=&searchText=7777792510067&startDate&storeNo&userNo=20168

# 1 - response  `productNo` by barcode
{
    "pageInfo": {
        "page": 1,
        "pageBlock": 1,
        "rowPerPage": 10,
        "pagePerBlock": 10,
        "totalRow": 1,
        "virtualNum": 1,
        "totalPage": 1,
        "totalBlock": 1,
        "startPage": 1,
        "endPage": 1,
        "isPrevBlock": 0,
        "isNextBlock": 0,
        "startIdx": 0
    },
    "list": [
        {
            "productNo": 276417,
            "productCategoryNo": 7188,
            "storeNo": 818,
            "originNo": 276417,
            "nameKr": "[W] 손질된 대파 200g",
            "nameVn": "[W] Hành paro cắt 3 khúc 200g",
            "nameEn": "[W] Leek, cut into 3 pieces, 200g",
            "barcode": "7777792510067",
            "price": 19000,
            "discountRate": 0.000,
            "isOrderable": false,
            "isShow": false,
            "isManageStock": false,
            "stock": 0,
            "isR18": false,
            "isRepresentative": false,
            "regDate": "2026-11-24T18:37:11",
            "file": {
                "fileNo": 548741290,
                "targetNo": 276417,
                "targetType": "PRODUCT",
                "fileName": "7777792510067-20261010T161828-2cd8cc4668.jpg",
                "storedFileName": "20261124/6e83a22537e24db4860243a4bcf23423.jpg",
                "fileSize": 581876,
                "contentType": "image/jpeg",
                "locale": "COMMON",
                "order": null
            },
            "category": {
                "productCategoryNo": 7188,
                "storeNo": 818,
                "categoryKr": "\uD83E\uDD6C친환경 싱싱야채",
                "categoryVn": "\uD83E\uDD6CRau tươi thân thiện với môi trường",
                "categoryEn": "\uD83E\uDD6C Eco-friendly Fresh Vegetables",
                "regDate": "2025-07-28T20:18:08",
                "isActive": true,
                "isMain": false,
                "order": 8,
                "file": null,
                "rawFile": null,
                "mainRegDate": null
            },
            "storeName": "청년마켓 2군 다이아몬드 아일랜드점",
            "management": {
                "source": "APP",
                "linkStatus": null,
                "productStatus": null,
                "variantStatus": null,
                "soldByWeight": false,
                "reviewRequired": false,
                "openIssues": []
            }
        }
    ]
}


# 2 - https://store.youthmarketvn.com/store/product/save 
trích xuất các giá trị từ API trên của sản phẩm đó và đặt vào các trường giá trị cho sản phẩm này 
form data
- productNo
- productCategoryNo
- storeNo
- originNo
- nameKr
- nameVn
- nameEn
- discountRate
- isOrderable
- isShow
- isManageStock
- isR18
- isRepresentative
- file.fileNo
- file.targetNo
- file.targetType
- file.fileName
- file.storedFileName
- file.fileSize
- file.contentType
- file.locale
- management.source
- management.soldByWeight
- management.reviewRequired
- regDate

các trường đặt biệt:
- isActive: mặc định là true
- replaceAdditionalProductCategories: mặc định là false
- price: lấy từ cột `PRICE` trong file xlsx



**LƯU Ý**
- tạo code này cho trang mới `update-price-bulk` thay vì dùng chung trang hiện tại - khác logic - cho nên cũng nên sắp xếp lại code cho có tổ chức cho nhiều trang nghiệp vụ khác nhau
- ko nên gọi liên tục vào các API đó nhằm hạn chế bị rate limit IP từ họ nên có cơ chế chia batch và tạm nghỉ
- thiết kế trang web sao cho khi upload sẽ thấy từng dòng record sản phẩm và mỗi dòng sản phẩm sẽ có cột status là 'đồng bộ' hay 'chưa đồng bộ'


# nếu discountRate = 0
thì update price như giá trong cột PRICE mong muốn
# nếu discountRate khác 0. ví dụ: 0.2; 0.3,...
thì tính ra price mới bằng công thức: giá trong cột PRICE mong muốn / (1 - discountRate)
