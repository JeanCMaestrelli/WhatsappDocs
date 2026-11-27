
namespace WhatsappDocsAPI.Models
{
    public class ResponseDto
    {
        public bool IsOk { get; set; }
        public string? Error { get; set; }
        public string? data { get; set; }
    }

    public class ResponseDto<T>
    {
        public bool IsOk { get; set; }
        public string? Error { get; set; }
        public T? data { get; set; }
    }

    public class ResponseDtoWithData<T>
    {
        public bool IsOk { get; set; }
        public string? Error { get; set; }
        public List<T>? Data { get; set; }
    }

}
