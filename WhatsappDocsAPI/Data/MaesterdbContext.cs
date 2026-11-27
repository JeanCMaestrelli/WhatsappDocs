using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using System;
using System.Collections.Generic;
using WhatsappDocsAPI.Models;

namespace WhatsappDocsAPI.Data;

public partial class MaesterdbContext : DbContext
{
    public MaesterdbContext(DbContextOptions<MaesterdbContext> options) : base(options) { }

    public virtual DbSet<AtestadosMedicos> AtestadosMedicos { get; set; }

    public virtual DbSet<AtestadosImg> AtestadosImgs { get; set; }

    public virtual DbSet<Pessoa> Pessoas { get; set; }

    public virtual DbSet<PessoaCelular> PessoaCelulares { get; set; }

    public virtual DbSet<PessoaAtestado> PessoaAtestados { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AtestadosMedicos>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("atestados_medicos_pkey");

            entity.ToTable("atestadosmedicos");

            entity.HasIndex(e => new { e.Celular });

            entity.HasIndex(e => new { e.Paciente, e.Data_Emissao, e.Cid, e.Profissional }, "atestados_medicos_paciente_data_emissao_cid_medico_nome_key").IsUnique();

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Afastamento_Duracao_Dias).HasColumnName("afastamento_duracao_dias");
            entity.Property(e => e.Afastamento_Inicio).HasColumnName("afastamento_inicio");
            entity.Property(e => e.Celular).HasColumnName("celular").HasMaxLength(20);
            entity.Property(e => e.Cid)
                .HasMaxLength(10)
                .HasColumnName("cid");
            entity.Property(e => e.Criado_em)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("criado_em");
            entity.Property(e => e.Data_Emissao)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("data_emissao");
            entity.Property(e => e.Local)
                .HasMaxLength(150)
                .HasColumnName("local");
            entity.Property(e => e.Num_Cons_Regional)
                .HasMaxLength(20)
                .HasColumnName("num_cons_regional");
            entity.Property(e => e.Profissional)
                .HasMaxLength(100)
                .HasColumnName("profissional");
            entity.Property(e => e.Cons_Reg_UF)
                .HasMaxLength(15)
                .IsFixedLength()
                .HasColumnName("cons_reg_uf");
            entity.Property(e => e.Paciente)
                .HasMaxLength(100)
                .HasColumnName("paciente");
            entity.Property(e => e.Integrado)
                .HasColumnName("integrado")
                .HasDefaultValue(false);
            entity.HasIndex(e => e.Integrado).HasFilter("\"integrado\" = false");
            entity.Property(e => e.Data_Integrado)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("data_integrado");

        });

        modelBuilder.Entity<AtestadosImg>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.ToTable("atestadosimagens");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Arquivo).HasColumnName("arquivo");
            entity.Property(e => e.AtestadosMedicosId).HasColumnName("atestadosmedicosid");
            entity.Property(e => e.Dataupload)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("dataupload");
            entity.Property(e => e.Mimetype)
                .HasMaxLength(150)
                .HasColumnName("mimetype");
            entity.Property(e => e.Tipo)
                .HasMaxLength(50)
                .HasColumnName("tipo");

            entity.HasOne<AtestadosMedicos>()
                .WithMany()
                .HasForeignKey(d => d.AtestadosMedicosId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => new { x.AtestadosMedicosId });
        });

        modelBuilder.Entity<Pessoa>(entity =>
        {
            entity.HasKey(e => e.Id);

            entity.ToTable("pessoa");

            entity.Property(e => e.Nome).HasMaxLength(150).IsRequired();

            entity.Property(e => e.Cpf).HasMaxLength(11).IsRequired();

            entity.Property(e => e.Matricula).HasMaxLength(20).IsRequired();

            entity.Property(e => e.Datacreated)
                .HasColumnType("timestamp without time zone");

            entity.Property(e => e.Dataupdated)
                .HasColumnType("timestamp without time zone");

            entity.Property(e => e.Ativo)
                .HasDefaultValue(true) // opcional: define que por padrão será ativo
                .IsRequired();

            entity.HasIndex(x => new { x.Nome }).IsUnique();
            entity.HasIndex(x => new { x.Matricula }).IsUnique();
            entity.HasIndex(x => new { x.Cpf }).IsUnique();

        });

        modelBuilder.Entity<PessoaCelular>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Celular).HasMaxLength(20).IsRequired();

            entity.HasIndex(x => x.PessoaId);
            entity.HasIndex(x => x.Celular).IsUnique();
            entity.HasIndex(x => new { x.PessoaId, x.Celular }).IsUnique();

            entity.HasOne(pc => pc.Pessoa)
                  .WithMany(p => p.PessoaCelulares)
                  .HasForeignKey(pc => pc.PessoaId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PessoaAtestado>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.PessoaId).IsRequired();
            entity.Property(e => e.AtestadoId).IsRequired();

            entity.HasIndex(x => x.PessoaId);
            entity.HasIndex(x => x.AtestadoId);
            entity.HasIndex(x => new { x.PessoaId, x.AtestadoId }).IsUnique();

            entity.HasOne(pa => pa.Pessoa)
                  .WithMany(p => p.PessoaAtestados)
                  .HasForeignKey(pa => pa.PessoaId)
                  .OnDelete(DeleteBehavior.Cascade);
        });


        modelBuilder.Entity<AtestadoProcesso>(entity =>
        {
            entity.HasKey(e => e.Id);

            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Celular)
                .HasMaxLength(20)
                .IsRequired();

            entity.Property(e => e.DataRecebimento)
                .HasColumnType("timestamp without time zone")
                .HasDefaultValueSql("now()");

            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValue("pendente");

            entity.Property(e => e.PessoaId);

            // Índices para acelerar validações
            entity.HasIndex(x => new { x.Celular, x.Status });

        });


        OnModelCreatingPartial(modelBuilder);
        ApplyLowerCaseConvention(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);

    private static void ApplyLowerCaseConvention(ModelBuilder modelBuilder)
    {
        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            entity.SetTableName((entity.GetTableName() ?? string.Empty).ToLower());

            foreach (var property in entity.GetProperties())
            {
                var columnName = property.GetColumnName(
                    StoreObjectIdentifier.Table(entity.GetTableName() ?? string.Empty, null));

                property.SetColumnName((columnName ?? string.Empty).ToLower());
            }

            foreach (var key in entity.GetKeys())
            {
                key.SetName((key.GetName() ?? string.Empty).ToLower());
            }

            foreach (var index in entity.GetIndexes())
            {
                index.SetDatabaseName((index.GetDatabaseName() ?? string.Empty).ToLower());
            }
        }
    }
}
