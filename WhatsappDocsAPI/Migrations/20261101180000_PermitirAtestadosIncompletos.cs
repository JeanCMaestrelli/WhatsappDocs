using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WhatsappDocsAPI.Migrations
{
    public partial class PermitirAtestadosIncompletos : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Dados nao identificados na imagem permanecem ausentes, sem valores ficticios.
            // Nao altera registros existentes, indices ou campos de controle.
            migrationBuilder.Sql("""
                ALTER TABLE atestadosmedicos
                  ALTER COLUMN paciente DROP NOT NULL,
                  ALTER COLUMN profissional DROP NOT NULL,
                  ALTER COLUMN num_cons_regional DROP NOT NULL,
                  ALTER COLUMN cons_reg_uf DROP NOT NULL,
                  ALTER COLUMN data_emissao DROP NOT NULL,
                  ALTER COLUMN cid DROP NOT NULL,
                  ALTER COLUMN afastamento_inicio DROP NOT NULL,
                  ALTER COLUMN afastamento_duracao_dias DROP NOT NULL;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // PostgreSQL impede a reversao se houver NULL. Nao substituir dados automaticamente.
            migrationBuilder.Sql("""
                ALTER TABLE atestadosmedicos
                  ALTER COLUMN paciente SET NOT NULL,
                  ALTER COLUMN profissional SET NOT NULL,
                  ALTER COLUMN num_cons_regional SET NOT NULL,
                  ALTER COLUMN cons_reg_uf SET NOT NULL,
                  ALTER COLUMN data_emissao SET NOT NULL,
                  ALTER COLUMN cid SET NOT NULL,
                  ALTER COLUMN afastamento_inicio SET NOT NULL,
                  ALTER COLUMN afastamento_duracao_dias SET NOT NULL;
                """);
        }
    }
}
