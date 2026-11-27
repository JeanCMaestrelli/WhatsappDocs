using Microsoft.EntityFrameworkCore;
using OnEstoque.Data;
using WhatsappDocsAPI.Data;
using WhatsappDocsAPI.Repositories;
using WhatsappDocsAPI.Repository;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "WhatsappDocsAPI",
        Version = "v1",
        Description = "API para gerenciamento de cadastros e imagens"
    });
});


builder.Services.AddDbContext<MaesterdbContext>(options =>
{
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"));
    if (builder.Configuration.GetValue<bool>("ApplyMigrationsOnly") &&
        builder.Configuration.GetValue<bool>("SkipSeedData"))
    {
        options.ReplaceService<Microsoft.EntityFrameworkCore.Migrations.IMigrationsSqlGenerator,
            SchemaOnlyMigrationsSqlGenerator>();
    }
});

builder.Services.AddScoped<DapperContext>();

builder.Services.AddScoped<AtestadosRepository>();
builder.Services.AddScoped<ImagensAtestadosRepository>();
builder.Services.AddScoped<PessoaRepository>();
builder.Services.AddScoped<AdmissaoRepository>();
builder.Services.AddScoped<WhatsappDocsAPI.Services.ConferenciaLinkService>();
builder.Services.AddRateLimiter(options => {
    options.AddFixedWindowLimiter("conferencia",limiter => {
        limiter.PermitLimit=120;limiter.Window=TimeSpan.FromMinutes(1);limiter.QueueLimit=0;
    });
    options.RejectionStatusCode=429;
});
builder.Services.AddHttpClient<WhatsappDocsAPI.Services.EvolutionWhatsAppService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

var Allow = "Cors";
builder.Services.AddCors(options =>
{
    options.AddPolicy(name: Allow,
    builder =>
    {
        builder.AllowAnyOrigin()
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

// Executado apenas pelo serviço de inicialização da stack, em banco separado.
if (builder.Configuration.GetValue<bool>("ApplyMigrationsOnly"))
{
    await using var scope = app.Services.CreateAsyncScope();
    var database = scope.ServiceProvider.GetRequiredService<MaesterdbContext>();
    await database.Database.MigrateAsync();
    return;
}

app.UseCors(Allow);

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (builder.Configuration.GetValue("HttpsRedirection:Enabled", true))
{
    app.UseHttpsRedirection();
}

app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();

app.Run();
