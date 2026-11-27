using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace WhatsappDocsAPI.Migrations
{
    /// <inheritdoc />
    public partial class criarbd : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "atestadoprocesso",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    celular = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true, defaultValue: "pendente"),
                    pessoaid = table.Column<int>(type: "integer", nullable: true),
                    datarecebimento = table.Column<DateTime>(type: "timestamp without time zone", nullable: true, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_atestadoprocesso", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "atestadosmedicos",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    paciente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    profissional = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    num_cons_regional = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    cons_reg_uf = table.Column<string>(type: "character(15)", fixedLength: true, maxLength: 15, nullable: false),
                    local = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    data_emissao = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    cid = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    afastamento_inicio = table.Column<DateOnly>(type: "date", nullable: false),
                    afastamento_duracao_dias = table.Column<int>(type: "integer", nullable: false),
                    criado_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    celular = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    status = table.Column<int>(type: "integer", nullable: false),
                    integrado = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    data_integrado = table.Column<DateTime>(type: "timestamp without time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("atestados_medicos_pkey", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "pessoa",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nome = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    cpf = table.Column<string>(type: "character varying(11)", maxLength: 11, nullable: false),
                    matricula = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ativo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    datacreated = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    dataupdated = table.Column<DateTime>(type: "timestamp without time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pessoa", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "atestadosimagens",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    atestadosmedicosid = table.Column<int>(type: "integer", nullable: false),
                    tipo = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    dataupload = table.Column<DateTime>(type: "timestamp without time zone", nullable: false, defaultValueSql: "CURRENT_TIMESTAMP"),
                    arquivo = table.Column<byte[]>(type: "bytea", nullable: false),
                    mimetype = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_atestadosimagens", x => x.id);
                    table.ForeignKey(
                        name: "FK_atestadosimagens_atestadosmedicos_atestadosmedicosid",
                        column: x => x.atestadosmedicosid,
                        principalTable: "atestadosmedicos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "pessoaatestados",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pessoaid = table.Column<int>(type: "integer", nullable: false),
                    atestadoid = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pessoaatestados", x => x.id);
                    table.ForeignKey(
                        name: "FK_pessoaatestados_pessoa_pessoaid",
                        column: x => x.pessoaid,
                        principalTable: "pessoa",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "pessoacelulares",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    pessoaid = table.Column<int>(type: "integer", nullable: false),
                    celular = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pessoacelulares", x => x.id);
                    table.ForeignKey(
                        name: "FK_pessoacelulares_pessoa_pessoaid",
                        column: x => x.pessoaid,
                        principalTable: "pessoa",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });


            migrationBuilder.CreateIndex(
                name: "ix_atestadoprocesso_celular_status",
                table: "atestadoprocesso",
                columns: new[] { "celular", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_atestadosimagens_atestadosmedicosid",
                table: "atestadosimagens",
                column: "atestadosmedicosid");

            migrationBuilder.CreateIndex(
                name: "atestados_medicos_paciente_data_emissao_cid_medico_nome_key",
                table: "atestadosmedicos",
                columns: new[] { "paciente", "data_emissao", "cid", "profissional" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_atestadosmedicos_celular",
                table: "atestadosmedicos",
                column: "celular");

            migrationBuilder.CreateIndex(
                name: "ix_atestadosmedicos_integrado",
                table: "atestadosmedicos",
                column: "integrado",
                filter: "\"integrado\" = false");

            migrationBuilder.CreateIndex(
                name: "ix_pessoa_cpf",
                table: "pessoa",
                column: "cpf",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pessoa_matricula",
                table: "pessoa",
                column: "matricula",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pessoa_nome",
                table: "pessoa",
                column: "nome",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pessoaatestados_atestadoid",
                table: "pessoaatestados",
                column: "atestadoid");

            migrationBuilder.CreateIndex(
                name: "ix_pessoaatestados_pessoaid",
                table: "pessoaatestados",
                column: "pessoaid");

            migrationBuilder.CreateIndex(
                name: "ix_pessoaatestados_pessoaid_atestadoid",
                table: "pessoaatestados",
                columns: new[] { "pessoaid", "atestadoid" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pessoacelulares_celular",
                table: "pessoacelulares",
                column: "celular");

            migrationBuilder.CreateIndex(
                name: "ix_pessoacelulares_pessoaid",
                table: "pessoacelulares",
                column: "pessoaid");

            migrationBuilder.CreateIndex(
                name: "ix_pessoacelulares_pessoaid_celular",
                table: "pessoacelulares",
                columns: new[] { "pessoaid", "celular" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "atestadoprocesso");

            migrationBuilder.DropTable(
                name: "atestadosimagens");

            migrationBuilder.DropTable(
                name: "pessoaatestados");

            migrationBuilder.DropTable(
                name: "pessoacelulares");

            migrationBuilder.DropTable(
                name: "atestadosmedicos");

            migrationBuilder.DropTable(
                name: "pessoa");
        }
    }
}
